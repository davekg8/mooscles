import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, Loader2 } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import type { DailyEntry, UserProfile, WeekDefinition, WeeklySettlement, CagnotteIdea } from './types'
import { buildWeeks, defaultWeek, todayInParis } from './utils/challengeConstants'
import { calculateWeekScore } from './utils/calculator'
import { buildRecap } from './utils/recap'
import { StorageService } from './services/storageService'
import { supabase, isSupabaseConfigured } from './services/supabaseClient'
import { disablePush } from './services/pushService'
import { LimitingFactorCard } from './components/LimitingFactorCard'
import { DailyLogSection } from './components/DailyLogSection'
import { WeeklyPollModal } from './components/WeeklyPollModal'
import { ProfileModal } from './components/ProfileModal'
import { AuthScreen } from './components/AuthScreen'
import { ProfileForm } from './components/ProfileForm'
import { WrappedStories } from './components/WrappedStories'
import { GroupRecapView } from './components/GroupRecapView'
import { sound } from './utils/audio'

// Les anciens onglets (Entraînement, Classement, Cagnotte) sont masqués depuis la fin
// du challenge : leurs composants restent dans src/components pour une prochaine édition.

const FullScreenLoader: React.FC = () => (
  <div className="min-h-screen bg-[#090A0D] flex items-center justify-center">
    <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
  </div>
)

// ------------------------------------------------------------------------------
// Application principale : Wrapped perso à l'ouverture, puis récap du groupe
// ------------------------------------------------------------------------------
const MainApp: React.FC<{
  session: Session
  profile: UserProfile
  onProfileChange: () => Promise<void>
}> = ({ session, profile, onProfileChange }) => {
  const userId = session.user.id
  const [today, setToday] = useState(todayInParis)
  const weeks = useMemo(() => buildWeeks(today), [today])
  const [users, setUsers] = useState<UserProfile[]>([])
  const [entries, setEntries] = useState<DailyEntry[]>([])
  const [settlements, setSettlements] = useState<WeeklySettlement[]>([])
  const [ideas, setIdeas] = useState<CagnotteIdea[]>([])
  const [loaded, setLoaded] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const wrappedStorageKey = `mooscles_wrapped_seen_2026_${userId}`
  const [showWrapped, setShowWrapped] = useState(() => {
    try {
      return localStorage.getItem(wrappedStorageKey) !== '1'
    } catch {
      return true
    }
  })
  const [pollWeek, setPollWeek] = useState<WeekDefinition | null>(null)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [catchUpMode, setCatchUpMode] = useState(false)
  const [selectedWeek, setSelectedWeek] = useState<WeekDefinition>(() => defaultWeek(buildWeeks(todayInParis())))
  const [selectedDate, setSelectedDate] = useState<string>(() => defaultWeek(buildWeeks(todayInParis())).startDate)

  const entriesRef = useRef<DailyEntry[]>([])
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())

  const markWrappedSeen = useCallback(() => {
    try {
      localStorage.setItem(wrappedStorageKey, '1')
    } catch {
      /* ignore */
    }
  }, [wrappedStorageKey])

  const closeWrapped = useCallback(() => {
    markWrappedSeen()
    setShowWrapped(false)
  }, [markWrappedSeen])

  const showError = useCallback((msg: string) => {
    setErrorMsg(msg)
    setTimeout(() => setErrorMsg(null), 4000)
  }, [])

  const refreshAll = useCallback(async () => {
    try {
      const [u, e, s, i] = await Promise.all([
        StorageService.getProfiles(userId),
        StorageService.getDailyEntries(),
        StorageService.getWeeklySettlements(),
        StorageService.getCagnotteIdeas(),
      ])
      setUsers(u)
      entriesRef.current = e
      setEntries(e)
      setSettlements(s)
      setIdeas(i)
      setLoaded(true)
    } catch (err) {
      showError('Impossible de charger les données : ' + (err as Error).message)
    }
  }, [userId, showError])

  // Chargement initial + temps réel + rafraîchissement au retour sur l'app
  useEffect(() => {
    refreshAll()

    let timer: ReturnType<typeof setTimeout> | undefined
    const debounced = () => {
      clearTimeout(timer)
      timer = setTimeout(refreshAll, 400)
    }
    const channel = supabase
      .channel('mooscles-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_entries' }, debounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'weekly_settlements' }, debounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cagnotte_ideas' }, debounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'idea_votes' }, debounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, debounced)
      .subscribe()

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setToday(todayInParis())
        refreshAll()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [refreshAll])

  // Nettoie les anciens paramètres d'URL (?tab=, ?poll=) venant des notifs
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.has('poll') || params.has('tab') || params.has('code')) {
      window.history.replaceState(null, '', '/')
    }
  }, [])

  const group = useMemo(
    () => buildRecap(users, entries, settlements, weeks, today),
    [users, entries, settlements, weeks, today]
  )
  const myRecap = group.users.find((r) => r.user.id === userId)

  // Dernière semaine terminée sans vote → bandeau pour voter son bilan
  const lastPastWeek = [...weeks].reverse().find((w) => w.isPast)
  const pendingPollWeek =
    lastPastWeek && !settlements.some((s) => s.userId === userId && s.weekNumber === lastPastWeek.weekNumber)
      ? lastPastWeek
      : undefined

  const currentSelectedWeek = weeks.find((w) => w.weekNumber === selectedWeek.weekNumber) ?? selectedWeek

  const handleSelectWeek = (w: WeekDefinition) => {
    sound.vibrate(15)
    setSelectedWeek(w)
    if (selectedDate < w.startDate || selectedDate > w.endDate) {
      setSelectedDate(w.startDate)
    }
  }

  const openCatchUp = () => {
    const unvoted = [...weeks]
      .reverse()
      .find((w) => !w.isFuture && !settlements.some((s) => s.userId === userId && s.weekNumber === w.weekNumber))
    const target = unvoted ?? weeks[weeks.length - 1]
    setSelectedWeek(target)
    setSelectedDate(target.startDate)
    setCatchUpMode(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const userWeekEntries = entries.filter(
    (e) => e.userId === userId && e.date >= currentSelectedWeek.startDate && e.date <= currentSelectedWeek.endDate
  )
  const catchUpWeekScore = calculateWeekScore(
    userWeekEntries.reduce((acc, curr) => acc + (curr.pushups || 0), 0),
    userWeekEntries.reduce((acc, curr) => acc + (curr.squats || 0), 0),
    userWeekEntries.reduce((acc, curr) => acc + (curr.plankSeconds || 0), 0)
  )
  const currentDayEntry = entries.find((e) => e.userId === userId && e.date === selectedDate)

  const handleUpdateEntry = (delta: {
    pushups?: number
    squats?: number
    plankSeconds?: number
    exactPushups?: number
    exactSquats?: number
    exactPlankSeconds?: number
  }) => {
    const date = selectedDate
    if (date > today) return
    const list = entriesRef.current
    const existing = list.find((e) => e.userId === userId && e.date === date)
    const base = existing ?? { pushups: 0, squats: 0, plankSeconds: 0 }
    const next: DailyEntry = {
      id: existing?.id ?? `tmp-${date}`,
      userId,
      date,
      pushups: delta.exactPushups ?? Math.max(0, base.pushups + (delta.pushups ?? 0)),
      squats: delta.exactSquats ?? Math.max(0, base.squats + (delta.squats ?? 0)),
      plankSeconds: delta.exactPlankSeconds ?? Math.max(0, base.plankSeconds + (delta.plankSeconds ?? 0)),
      updatedAt: new Date().toISOString(),
    }
    const updated = existing ? list.map((e) => (e === existing ? next : e)) : [...list, next]
    entriesRef.current = updated
    setEntries(updated)

    saveQueue.current = saveQueue.current.then(() =>
      StorageService.saveDailyEntry(userId, date, undefined, {
        exactPushups: next.pushups,
        exactSquats: next.squats,
        exactPlankSeconds: next.plankSeconds,
      }).catch((err) => {
        showError("Pas enregistré ! Vérifie ta connexion. (" + (err as Error).message + ')')
        refreshAll()
      })
    )
  }

  const pollScore = useMemo(() => {
    if (!pollWeek) return calculateWeekScore(0, 0, 0)
    const we = entries.filter((e) => e.userId === userId && e.date >= pollWeek.startDate && e.date <= pollWeek.endDate)
    return calculateWeekScore(
      we.reduce((a, e) => a + e.pushups, 0),
      we.reduce((a, e) => a + e.squats, 0),
      we.reduce((a, e) => a + e.plankSeconds, 0)
    )
  }, [pollWeek, entries, userId])

  const handleConfirmWeeklyScore = async (score: number) => {
    if (!pollWeek) return
    try {
      await StorageService.recordWeeklyScore(pollWeek.weekNumber, score)
      setSettlements(await StorageService.getWeeklySettlements())
    } catch (err) {
      showError((err as Error).message)
    }
  }

  const handleLogout = async () => {
    try {
      await disablePush()
    } catch {
      /* ignore */
    }
    await supabase.auth.signOut()
  }

  const me = users.find((u) => u.id === userId) ?? profile

  useEffect(() => {
    if (loaded && showWrapped && myRecap) {
      markWrappedSeen()
    }
  }, [loaded, showWrapped, myRecap, markWrappedSeen])

  if (!loaded) return <FullScreenLoader />

  return (
    <div className="min-h-screen bg-[#090A0D] text-zinc-100 flex flex-col font-sans pb-10">
      {showWrapped && myRecap && (
        <WrappedStories recap={myRecap} group={group} onClose={closeWrapped} />
      )}

      <header className="sticky top-0 z-40 bg-[#090A0D]/95 backdrop-blur-xl border-b border-[#232734] px-4 py-3 pt-safe">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/brand/emblem.webp" alt="Mooscles" width={40} height={40} className="w-10 h-10 object-contain" />
            <div>
              <span className="font-black text-sm tracking-widest uppercase text-white font-mono block">MOOSCLES</span>
              <span className="text-xs text-zinc-300 font-medium">Récap • 19 Oct — 20 Déc 2026</span>
            </div>
          </div>
          <button
            onClick={() => setProfileModalOpen(true)}
            className="flex items-center gap-1.5 bg-[#161922] border border-[#2B3142] hover:border-zinc-500 text-zinc-100 text-xs font-bold rounded-xl pl-2 pr-2.5 py-2 max-w-[140px]"
          >
            <span className="text-sm">{me.avatar || '🐮'}</span>
            <span className="truncate">{me.name}</span>
          </button>
        </div>
      </header>

      <main className="max-w-xl mx-auto w-full px-3.5 sm:px-4 pt-3.5 flex-1">
        {errorMsg && (
          <div className="mb-3 p-3 rounded-xl bg-red-950/70 border border-red-500/50 text-xs font-semibold text-red-200">
            {errorMsg}
          </div>
        )}

        {catchUpMode ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => setCatchUpMode(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161922] border border-[#2B3142] text-xs font-mono font-bold text-zinc-100 hover:border-zinc-500 active:scale-95 transition-all"
              >
                <ArrowLeft className="w-4 h-4" /> Retour au récap
              </button>
              <span className="text-[11px] font-mono uppercase font-bold text-zinc-400">Rattrapage</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <select
                  value={currentSelectedWeek.weekNumber}
                  onChange={(e) => {
                    const w = weeks.find((item) => item.weekNumber === Number(e.target.value))
                    if (w) handleSelectWeek(w)
                  }}
                  className="w-full bg-[#161922] border border-[#2B3142] text-zinc-100 text-xs font-bold rounded-xl px-3 py-2.5 appearance-none focus:outline-none focus:border-zinc-400"
                >
                  {weeks.map((w) => {
                    const voted = settlements.some((s) => s.userId === userId && s.weekNumber === w.weekNumber)
                    return (
                      <option key={w.weekNumber} value={w.weekNumber} className="bg-[#161922] text-zinc-100">
                        S{w.weekNumber} • {w.startDate.slice(8)}/{w.startDate.slice(5, 7)} au {w.endDate.slice(8)}/{w.endDate.slice(5, 7)} {voted ? '✓' : '• bilan non voté'}
                      </option>
                    )
                  })}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              </div>

              <button
                onClick={() => setPollWeek(currentSelectedWeek)}
                className="px-3.5 py-2.5 rounded-xl bg-[#D4F932] hover:bg-[#c2e72a] text-[#090A0D] text-xs font-black tracking-tight whitespace-nowrap active:scale-95 transition-all"
              >
                Bilan S{currentSelectedWeek.weekNumber}
              </button>
            </div>

            <LimitingFactorCard
              score={catchUpWeekScore}
              userName={me.name}
              weekLabel={currentSelectedWeek.label}
            />
            <DailyLogSection
              selectedWeek={currentSelectedWeek}
              selectedDate={selectedDate}
              today={today}
              onSelectDate={setSelectedDate}
              currentEntry={currentDayEntry}
              onUpdateEntry={handleUpdateEntry}
            />
          </div>
        ) : (
          <>
            {pendingPollWeek && (
              <button
                onClick={() => setPollWeek(pendingPollWeek)}
                className="w-full mb-3 p-3 rounded-xl bg-[#D4F932] text-black text-left text-xs font-bold flex items-center justify-between"
              >
                <span>📜 Semaine {pendingPollWeek.weekNumber} terminée : vote ton bilan !</span>
                <span className="font-black">→</span>
              </button>
            )}

            <GroupRecapView
              group={group}
              ideas={ideas}
              currentUserId={userId}
              onReplayWrapped={() => setShowWrapped(true)}
              onOpenCatchUp={openCatchUp}
            />
          </>
        )}
      </main>

      {pollWeek && (
        <WeeklyPollModal
          isOpen
          onClose={() => setPollWeek(null)}
          selectedWeek={pollWeek}
          userName={me.name}
          userId={userId}
          computedScore={pollScore}
          currentSettlementScore={
            settlements.find((s) => s.userId === userId && s.weekNumber === pollWeek.weekNumber)?.score
          }
          onConfirmScore={handleConfirmWeeklyScore}
        />
      )}

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={me}
        email={session.user.email}
        onSave={async (v) => {
          await StorageService.updateMyProfile(userId, v)
          await onProfileChange()
          await refreshAll()
        }}
        onLogout={handleLogout}
      />
    </div>
  )
}

// ------------------------------------------------------------------------------
// Nouveau mot de passe (après clic sur le lien "mot de passe oublié")
// ------------------------------------------------------------------------------
const NewPasswordScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="min-h-screen bg-[#090A0D] flex items-center justify-center px-4">
      <form
        className="w-full max-w-sm rounded-2xl bg-[#141720] border border-[#2B3142] p-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const { error } = await supabase.auth.updateUser({ password })
          if (error) setError(error.message)
          else onDone()
        }}
      >
        <h2 className="text-base font-bold text-white">Nouveau mot de passe</h2>
        <input
          type="password"
          minLength={6}
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-[#1C202C] border border-[#32384A] rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button className="w-full py-3 rounded-xl bg-[#D4F932] text-black font-mono font-black text-xs uppercase">
          Enregistrer
        </button>
      </form>
    </div>
  )
}

// ------------------------------------------------------------------------------
// Racine : session → profil → app
// ------------------------------------------------------------------------------
export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  const loadProfile = useCallback(async () => {
    if (!userId) return
    try {
      setProfile(await StorageService.getMyProfile(userId))
    } catch {
      setProfile(null)
    }
  }, [userId])

  useEffect(() => {
    setProfile(undefined)
    if (userId) loadProfile()
  }, [userId, loadProfile])

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-[#090A0D] text-red-300 flex items-center justify-center p-6 text-sm text-center">
        Configuration Supabase manquante (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
      </div>
    )
  }

  if (session === undefined) return <FullScreenLoader />
  if (recovering && session) return <NewPasswordScreen onDone={() => setRecovering(false)} />
  if (!session) return <AuthScreen />
  if (profile === undefined) return <FullScreenLoader />

  if (profile === null) {
    return (
      <div className="min-h-screen bg-[#090A0D] text-zinc-100 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <img src="/brand/mascot.webp" alt="Mooscles" width={640} height={511} className="w-48 h-auto mx-auto mb-5" />
          <ProfileForm
            title="Rejoindre le challenge"
            subtitle="Demande le code d'invitation à l'organisateur du groupe."
            askInviteCode
            submitLabel="C'est parti !"
            onSubmit={async (v) => {
              await StorageService.joinChallenge(v.code, v.name, v.avatar, v.color)
              await loadProfile()
            }}
            footer={
              <button
                type="button"
                onClick={() => supabase.auth.signOut()}
                className="w-full text-xs text-zinc-400 hover:text-white font-semibold"
              >
                Utiliser un autre compte
              </button>
            }
          />
        </div>
      </div>
    )
  }

  return <MainApp key={session.user.id} session={session} profile={profile} onProfileChange={loadProfile} />
}

export default App
