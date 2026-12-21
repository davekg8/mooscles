import React, { useCallback, useEffect, useRef, useState } from 'react'
import { X, ChevronRight } from 'lucide-react'
import type { GroupRecap, UserRecap } from '../utils/recap'
import { eiffelTowers, episodes, formatDuration, formatEuros, formatLongDate, tonnesLifted } from '../utils/recap'
import { sound } from '../utils/audio'

// ------------------------------------------------------------------------------
// Mooscles Wrapped : stories plein écran affichées à l'ouverture de l'app
// ------------------------------------------------------------------------------

const SLIDE_DURATION = 6500

function useCountUp(target: number, duration = 1400) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(Math.round(target * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

const Count: React.FC<{ value: number; format?: (n: number) => string }> = ({ value, format }) => {
  const v = useCountUp(value)
  return <>{format ? format(v) : v.toLocaleString('fr-FR')}</>
}

const Rise: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({
  delay = 0,
  className = '',
  children,
}) => (
  <div className={`wr-rise ${className}`} style={{ animationDelay: `${delay}ms` }}>
    {children}
  </div>
)

const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Rise>
    <span className="inline-block text-[11px] font-mono font-black uppercase tracking-[0.2em] px-2.5 py-1 rounded-full bg-black/25 text-white/90">
      {children}
    </span>
  </Rise>
)

const rankLabel = (rank: number, total: number) =>
  rank === 1 ? '🥇 N°1 du groupe' : rank === 2 ? '🥈 2e du groupe' : rank === 3 ? '🥉 3e du groupe' : `${rank}e sur ${total}`

interface Slide {
  bg: string
  /** Fond clair : textes de l'interface (logo, barres, aide) en noir */
  light?: boolean
  render: () => React.ReactNode
}

interface WrappedStoriesProps {
  recap: UserRecap
  group: GroupRecap
  onClose: () => void
}

export const WrappedStories: React.FC<WrappedStoriesProps> = ({ recap: r, group, onClose }) => {
  const total = group.users.length
  const firstName = r.user.name.split(' ')[0]
  const nWeeks = r.weeks.length

  const slides: Slide[] = [
    {
      bg: 'from-[#0f1115] via-[#1b2410] to-[#3d4f07]',
      render: () => (
        <div className="flex flex-col items-center text-center gap-5">
          <Rise>
            <img src="/brand/mascot.webp" alt="" width={640} height={511} className="w-52 h-auto wr-float" />
          </Rise>
          <Rise delay={200}>
            <p className="text-sm font-mono font-bold uppercase tracking-[0.25em] text-[#D4F932]">Mooscles Wrapped 2026</p>
          </Rise>
          <Rise delay={400}>
            <h1 className="text-4xl font-black leading-tight">
              {firstName},<br />c'est l'heure du bilan.
            </h1>
          </Rise>
          <Rise delay={700}>
            <p className="text-base text-white/80 max-w-xs">
              {nWeeks} semaines. {r.totalDays} jours. Pompes, squats et gainage. Voyons ce que tu as donné. {r.user.avatar}
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#D4F932] via-[#a3d10f] to-[#4d7a00]',
      light: true,
      render: () => (
        <div className="text-black">
          <Kicker>Pompes</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-lg font-bold">Au total, tu as enchaîné</p>
          </Rise>
          <Rise delay={350}>
            <p className="text-[5.5rem] leading-none font-black tabular-nums tracking-tighter my-2">
              <Count value={r.pushups} />
            </p>
            <p className="text-2xl font-black">pompes 💪</p>
          </Rise>
          <Rise delay={900} className="mt-8 space-y-2">
            <p className="text-base font-semibold">
              Soit environ <strong className="font-black">{tonnesLifted(r.pushups).toLocaleString('fr-FR')} tonnes</strong>{' '}
              soulevées.
            </p>
            <p className="inline-block mt-2 text-sm font-mono font-black px-3 py-1.5 rounded-xl bg-black text-[#D4F932]">
              {rankLabel(r.rankPushups, total)}
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#4f46e5] via-[#7c3aed] to-[#db2777]',
      render: () => (
        <div>
          <Kicker>Squats</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-lg font-bold text-white/90">Tes cuisses s'en souviennent encore</p>
          </Rise>
          <Rise delay={350}>
            <p className="text-[5.5rem] leading-none font-black tabular-nums tracking-tighter my-2">
              <Count value={r.squats} />
            </p>
            <p className="text-2xl font-black">squats 🦵</p>
          </Rise>
          <Rise delay={900} className="mt-8 space-y-2">
            <p className="text-base font-semibold text-white/90">
              Ça fait <strong className="font-black text-white">{eiffelTowers(r.squats).toLocaleString('fr-FR')} fois</strong>{' '}
              la hauteur de la Tour Eiffel en dénivelé 🗼
            </p>
            <p className="inline-block mt-2 text-sm font-mono font-black px-3 py-1.5 rounded-xl bg-white text-[#4f46e5]">
              {rankLabel(r.rankSquats, total)}
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#0e7490] via-[#0891b2] to-[#10b981]',
      render: () => (
        <div>
          <Kicker>Gainage</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-lg font-bold text-white/90">Immobile, mais pas inactif</p>
          </Rise>
          <Rise delay={350}>
            <p className="text-[4.5rem] leading-none font-black tabular-nums tracking-tighter my-2">
              <Count value={r.plankSeconds} format={formatDuration} />
            </p>
            <p className="text-2xl font-black">de gainage 🧱</p>
          </Rise>
          <Rise delay={900} className="mt-8 space-y-2">
            <p className="text-base font-semibold text-white/90">
              L'équivalent de <strong className="font-black text-white">{episodes(r.plankSeconds).toLocaleString('fr-FR')} épisodes</strong>{' '}
              de série… en planche.
            </p>
            <p className="inline-block mt-2 text-sm font-mono font-black px-3 py-1.5 rounded-xl bg-white text-[#0e7490]">
              {rankLabel(r.rankPlank, total)}
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#f97316] via-[#ef4444] to-[#be123c]',
      render: () => (
        <div>
          <Kicker>Régularité</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-lg font-bold text-white/90">Tu t'es entraîné</p>
          </Rise>
          <Rise delay={350}>
            <p className="text-[5.5rem] leading-none font-black tabular-nums tracking-tighter my-2">
              <Count value={r.activeDays} />
              <span className="text-4xl text-white/70"> / {r.totalDays}</span>
            </p>
            <p className="text-2xl font-black">jours 📅</p>
          </Rise>
          <Rise delay={900} className="mt-8 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-black/25 p-4">
              <p className="text-[11px] font-mono font-bold uppercase text-white/70">Plus longue série</p>
              <p className="text-3xl font-black mt-1">🔥 {r.longestStreak} j</p>
            </div>
            <div className="rounded-2xl bg-black/25 p-4">
              <p className="text-[11px] font-mono font-bold uppercase text-white/70">Jour préféré</p>
              <p className="text-2xl font-black mt-1 capitalize">{r.favoriteWeekday ?? '—'}</p>
            </div>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#111827] via-[#1f2937] to-[#374151]',
      render: () => (
        <div>
          <Kicker>Ta journée de légende</Kicker>
          {r.bestDay ? (
            <>
              <Rise delay={250} className="mt-6">
                <p className="text-lg font-bold text-white/80">Le jour où tu as tout donné :</p>
                <p className="text-4xl font-black capitalize mt-2 text-[#D4F932]">{formatLongDate(r.bestDay.date)}</p>
              </Rise>
              <Rise delay={700} className="mt-8 space-y-3">
                {[
                  { l: 'Pompes', v: r.bestDay.pushups.toLocaleString('fr-FR'), e: '💪' },
                  { l: 'Squats', v: r.bestDay.squats.toLocaleString('fr-FR'), e: '🦵' },
                  { l: 'Gainage', v: formatDuration(r.bestDay.plankSeconds), e: '🧱' },
                ].map((x) => (
                  <div key={x.l} className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
                    <span className="font-bold">
                      {x.e} {x.l}
                    </span>
                    <span className="text-2xl font-black tabular-nums">{x.v}</span>
                  </div>
                ))}
              </Rise>
            </>
          ) : (
            <Rise delay={250} className="mt-6">
              <p className="text-3xl font-black">Aucune séance enregistrée… 🫣</p>
              <p className="text-white/70 mt-3">Le prochain challenge sera le bon !</p>
            </Rise>
          )}
        </div>
      ),
    },
    {
      bg: 'from-[#14532d] via-[#166534] to-[#15803d]',
      render: () => (
        <div>
          <Kicker>Tes semaines</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-[5.5rem] leading-none font-black tabular-nums tracking-tighter">
              <Count value={r.perfectWeeks} />
              <span className="text-4xl text-white/70"> / {nWeeks}</span>
            </p>
            <p className="text-2xl font-black mt-2">semaines parfaites à 5/5 ✅</p>
          </Rise>
          <Rise delay={700} className="mt-8 grid grid-cols-5 gap-2">
            {r.weeks.map((w, i) => (
              <div
                key={w.weekNumber}
                className={`wr-pop rounded-xl py-2 text-center ${w.tier === 5 ? 'bg-[#D4F932] text-black' : 'bg-black/30 text-white'}`}
                style={{ animationDelay: `${750 + i * 60}ms` }}
              >
                <p className="text-[10px] font-mono font-bold opacity-70">S{w.weekNumber}</p>
                <p className="text-lg font-black tabular-nums">{w.tier}/5</p>
              </div>
            ))}
          </Rise>
          {r.bestWeek && (
            <Rise delay={1300} className="mt-6">
              <p className="text-base font-semibold text-white/90">
                Ta meilleure semaine : <strong className="text-white font-black">la S{r.bestWeek.weekNumber}</strong> avec{' '}
                {r.bestWeek.pushups} pompes et {r.bestWeek.squats} squats.
              </p>
            </Rise>
          )}
        </div>
      ),
    },
    {
      bg: 'from-[#78350f] via-[#b45309] to-[#f59e0b]',
      render: () => (
        <div>
          <Kicker>La cagnotte</Kicker>
          <Rise delay={200} className="mt-6">
            <p className="text-lg font-bold text-white/90">Ta contribution à la cagnotte</p>
          </Rise>
          <Rise delay={350}>
            <p className="text-[5.5rem] leading-none font-black tabular-nums tracking-tighter my-2">
              <Count value={r.totalFines} format={formatEuros} />
            </p>
          </Rise>
          <Rise delay={900} className="mt-6 space-y-3">
            <p className="text-xl font-black">
              {r.totalFines === 0
                ? 'Pas un centime. Tu as tout économisé 🤑'
                : r.totalFines <= 5
                  ? 'Presque rien. Bien joué, petit malin 😎'
                  : 'Merci pour ta générosité, la cagnotte te salue 🙏'}
            </p>
            <p className="text-base text-white/85">
              Au total, le groupe a réuni <strong className="font-black text-white">{formatEuros(group.totalFines)}</strong>.
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#1e1b4b] via-[#312e81] to-[#6d28d9]',
      render: () => (
        <div className="text-center flex flex-col items-center">
          <Kicker>Ton profil Mooscles</Kicker>
          <Rise delay={300} className="mt-8">
            <div className="text-[7rem] leading-none wr-float">{r.persona.emoji}</div>
          </Rise>
          <Rise delay={700}>
            <h2 className="text-4xl font-black mt-4">{r.persona.title}</h2>
          </Rise>
          <Rise delay={1000}>
            <p className="text-base text-white/85 mt-3 max-w-xs">{r.persona.description}</p>
          </Rise>
          <Rise delay={1400} className="mt-8">
            <p className="text-sm font-mono font-black px-4 py-2 rounded-xl bg-white text-[#312e81]">
              Classement général : {rankLabel(r.rankOverall, total)}
            </p>
          </Rise>
        </div>
      ),
    },
    {
      bg: 'from-[#090A0D] via-[#141720] to-[#1f2a0a]',
      render: () => (
        <div>
          <Rise>
            <p className="text-sm font-mono font-bold uppercase tracking-[0.25em] text-[#D4F932] text-center">
              Mon Mooscles Wrapped 2026
            </p>
          </Rise>
          <Rise delay={200} className="mt-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#D4F932] to-[#86b300] text-black p-5 shadow-2xl">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{r.user.avatar}</span>
                <div className="min-w-0">
                  <p className="text-xl font-black truncate">{r.user.name}</p>
                  <p className="text-sm font-bold">
                    {r.persona.emoji} {r.persona.title}
                  </p>
                </div>
                <span className="ml-auto text-2xl font-black">#{r.rankOverall}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-5">
                {[
                  { l: 'Pompes', v: r.pushups.toLocaleString('fr-FR') },
                  { l: 'Squats', v: r.squats.toLocaleString('fr-FR') },
                  { l: 'Gainage', v: formatDuration(r.plankSeconds) },
                  { l: 'Semaines 5/5', v: `${r.perfectWeeks}/${nWeeks}` },
                  { l: 'Jours actifs', v: `${r.activeDays}` },
                  { l: 'Cagnotte', v: formatEuros(r.totalFines) },
                ].map((x) => (
                  <div key={x.l} className="rounded-xl bg-black/10 px-3 py-2">
                    <p className="text-[10px] font-mono font-black uppercase opacity-70">{x.l}</p>
                    <p className="text-xl font-black tabular-nums">{x.v}</p>
                  </div>
                ))}
              </div>
            </div>
          </Rise>
          <Rise delay={600} className="mt-6">
            <button
              onClick={(e) => {
                e.stopPropagation()
                onClose()
              }}
              className="w-full py-4 rounded-2xl bg-white text-black font-black text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              Voir le récap du groupe <ChevronRight className="w-5 h-5" />
            </button>
          </Rise>
        </div>
      ),
    },
  ]

  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const longPress = useRef(false)
  const elapsed = useRef(0)
  const isLast = index === slides.length - 1

  const go = useCallback(
    (delta: number) => {
      elapsed.current = 0
      setProgress(0)
      setIndex((i) => {
        const next = i + delta
        if (next < 0) return 0
        if (next >= slides.length) return slides.length - 1
        return next
      })
      sound.vibrate(10)
    },
    [slides.length]
  )

  // Avance automatique
  useEffect(() => {
    if (paused || isLast) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      elapsed.current += now - last
      last = now
      const p = elapsed.current / SLIDE_DURATION
      if (p >= 1) {
        go(1)
        return
      }
      setProgress(p)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused, isLast, index, go])

  // Clavier (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const slide = slides[index]

  return (
    <div
      className={`fixed inset-0 z-[60] bg-gradient-to-br ${slide.bg} text-white transition-colors duration-500 select-none`}
      onPointerDown={() => {
        longPress.current = false
        pressTimer.current = setTimeout(() => {
          longPress.current = true
          setPaused(true)
        }, 250)
      }}
      onPointerUp={(e) => {
        clearTimeout(pressTimer.current)
        if (longPress.current) {
          setPaused(false)
          return
        }
        const x = e.clientX / window.innerWidth
        if (x < 0.3) go(-1)
        else if (!isLast) go(1)
      }}
      onPointerLeave={() => {
        clearTimeout(pressTimer.current)
        if (longPress.current) setPaused(false)
      }}
    >
      <div className="absolute inset-0 wr-grain pointer-events-none" />

      <div className="relative h-full max-w-md mx-auto flex flex-col px-5 pt-safe pb-safe">
        {/* Barres de progression */}
        <div className="flex gap-1 pt-2">
          {slides.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full overflow-hidden ${slide.light ? 'bg-black/20' : 'bg-white/25'}`}>
              <div
                className={`h-full rounded-full ${slide.light ? 'bg-black' : 'bg-white'}`}
                style={{ width: `${i < index ? 100 : i === index ? (isLast ? 100 : progress * 100) : 0}%` }}
              />
            </div>
          ))}
        </div>

        <div className={`flex items-center justify-between mt-3 ${slide.light ? 'text-black' : ''}`}>
          <div className="flex items-center gap-2">
            <img src="/brand/emblem.webp" alt="" width={28} height={28} className="w-7 h-7" />
            <span className="text-xs font-mono font-black tracking-widest uppercase">Mooscles</span>
          </div>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => {
              e.stopPropagation()
              onClose()
            }}
            aria-label="Passer"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-black/25 hover:bg-black/40"
          >
            Passer <X className="w-4 h-4" />
          </button>
        </div>

        <div key={index} className="flex-1 flex flex-col justify-center py-6">
          {slide.render()}
        </div>

        {!isLast && (
          <p className={`text-center text-[11px] font-mono pb-2 ${slide.light ? 'text-black/60' : 'text-white/60'}`}>
            Touche pour continuer • maintiens pour pause
          </p>
        )}
      </div>
    </div>
  )
}
