import React from 'react'
import { CalendarPlus, PlayCircle } from 'lucide-react'
import type { CagnotteIdea } from '../types'
import type { GroupRecap, UserRecap } from '../utils/recap'
import { formatDuration, formatEuros, formatLongDate, tonnesLifted, eiffelTowers } from '../utils/recap'

// ------------------------------------------------------------------------------
// Récapitulatif général du groupe (unique onglet de l'app après le challenge)
// ------------------------------------------------------------------------------

interface GroupRecapViewProps {
  group: GroupRecap
  ideas: CagnotteIdea[]
  currentUserId: string
  onReplayWrapped: () => void
  onOpenCatchUp: () => void
}

const Card: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <section className="rounded-2xl bg-[#141720] border border-[#2B3142] p-4">
    <div className="flex items-baseline justify-between mb-3">
      <h2 className="text-xs font-mono font-black uppercase tracking-wider text-zinc-200">{title}</h2>
      {subtitle && <span className="text-[11px] font-mono text-zinc-400">{subtitle}</span>}
    </div>
    {children}
  </section>
)

const Podium: React.FC<{
  title: string
  emoji: string
  ranked: UserRecap[]
  value: (r: UserRecap) => string
  currentUserId: string
}> = ({ title, emoji, ranked, value, currentUserId }) => {
  const top = ranked.slice(0, 3)
  const order = [top[1], top[0], top[2]]
  const heights = ['h-14', 'h-20', 'h-10']
  const medals = ['🥈', '🥇', '🥉']
  return (
    <div className="rounded-xl bg-[#1C202C] border border-[#32384A] p-3">
      <p className="text-[11px] font-mono font-black uppercase text-zinc-300 mb-2">
        {emoji} {title}
      </p>
      <div className="grid grid-cols-3 gap-1.5 items-end">
        {order.map((r, i) =>
          r ? (
            <div key={r.user.id} className="flex flex-col items-center min-w-0">
              <span className="text-xl">{r.user.avatar}</span>
              <span
                className={`text-[11px] font-bold truncate max-w-full ${r.user.id === currentUserId ? 'text-[#D4F932]' : 'text-white'}`}
              >
                {r.user.name}
              </span>
              <span className="text-[10px] font-mono text-zinc-300 tabular-nums">{value(r)}</span>
              <div
                className={`${heights[i]} w-full mt-1 rounded-t-lg flex items-start justify-center pt-1 ${
                  i === 1 ? 'bg-[#D4F932]/90' : 'bg-[#2B3142]'
                }`}
              >
                <span className="text-sm">{medals[i]}</span>
              </div>
            </div>
          ) : (
            <div key={i} />
          )
        )}
      </div>
    </div>
  )
}

const formatK = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}k` : `${n}`)

export const GroupRecapView: React.FC<GroupRecapViewProps> = ({
  group,
  ideas,
  currentUserId,
  onReplayWrapped,
  onOpenCatchUp,
}) => {
  const users = group.users
  const nWeeks = group.weekly.length
  const maxWeekly = Math.max(1, ...group.weekly.map((w) => w.pushups + w.squats))

  const by = (key: (r: UserRecap) => number) => [...users].sort((a, b) => key(b) - key(a))
  const mostRegular = by((r) => r.activeDays)[0]
  const longestStreak = by((r) => r.longestStreak)[0]
  const mostPerfect = by((r) => r.perfectWeeks)[0]
  const bestDayUser = by((r) => (r.bestDay ? r.bestDay.pushups + r.bestDay.squats : 0))[0]
  const biggestDonor = by((r) => r.totalFines)[0]
  const topIdea = [...ideas].sort((a, b) => b.votes.length - a.votes.length)[0]

  const awards = [
    mostRegular && { emoji: '🕰️', title: 'Le plus régulier', user: mostRegular, detail: `${mostRegular.activeDays} jours actifs` },
    longestStreak && { emoji: '🔥', title: 'Plus longue série', user: longestStreak, detail: `${longestStreak.longestStreak} jours d'affilée` },
    mostPerfect && { emoji: '🏆', title: 'Roi du 5/5', user: mostPerfect, detail: `${mostPerfect.perfectWeeks}/${nWeeks} semaines parfaites` },
    bestDayUser?.bestDay && {
      emoji: '🚀',
      title: 'Journée record',
      user: bestDayUser,
      detail: `${bestDayUser.bestDay.pushups + bestDayUser.bestDay.squats} reps le ${formatLongDate(bestDayUser.bestDay.date)}`,
    },
    biggestDonor &&
      biggestDonor.totalFines > 0 && { emoji: '💸', title: 'Le grand mécène', user: biggestDonor, detail: `${formatEuros(biggestDonor.totalFines)} versés` },
  ].filter(Boolean) as { emoji: string; title: string; user: UserRecap; detail: string }[]

  return (
    <div className="space-y-3.5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#D4F932] via-[#a3d10f] to-[#4d7a00] text-black p-5">
        <img
          src="/brand/mascot.webp"
          alt=""
          width={640}
          height={511}
          className="absolute right-2 bottom-2 w-32 h-auto pointer-events-none"
        />
        <p className="text-[11px] font-mono font-black uppercase tracking-[0.2em]">Terminé • 19/10 → 20/12</p>
        <h1 className="text-3xl font-black leading-tight mt-1 max-w-[70%]">Le récap Mooscles 2026</h1>
        <p className="text-sm font-semibold mt-1 max-w-[65%]">
          {users.length} athlètes, {nWeeks} semaines, {group.activeDays} séances.
        </p>
        <button
          onClick={onReplayWrapped}
          className="relative mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-[#D4F932] text-xs font-mono font-black uppercase active:scale-95 transition-transform"
        >
          <PlayCircle className="w-4 h-4" /> Mooscles Wrapped
        </button>
      </section>

      {/* Totaux du groupe */}
      <Card title="Total collectif">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { l: 'Pompes', v: group.pushups.toLocaleString('fr-FR'), s: `≈ ${tonnesLifted(group.pushups).toLocaleString('fr-FR')} t soulevées` },
            { l: 'Squats', v: group.squats.toLocaleString('fr-FR'), s: `≈ ${eiffelTowers(group.squats).toLocaleString('fr-FR')} Tours Eiffel` },
            { l: 'Gainage', v: formatDuration(group.plankSeconds), s: 'cumulés' },
          ].map((x) => (
            <div key={x.l} className="bg-[#1C202C] rounded-xl p-3 border border-[#32384A]">
              <span className="text-[11px] font-mono text-zinc-300 uppercase block font-semibold">{x.l}</span>
              <span className="text-lg font-mono font-black text-white tabular-nums mt-0.5 block">{x.v}</span>
              <span className="text-[10px] text-zinc-400 block mt-0.5 leading-tight">{x.s}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2 text-center">
          <div className="bg-[#1C202C] rounded-xl p-3 border border-[#32384A]">
            <span className="text-[11px] font-mono text-zinc-300 uppercase block font-semibold">Semaines 5/5</span>
            <span className="text-lg font-mono font-black text-emerald-300 tabular-nums">
              {group.perfectWeeks}
              <span className="text-zinc-400 text-sm"> / {nWeeks * users.length}</span>
            </span>
          </div>
          <div className="bg-[#1C202C] rounded-xl p-3 border border-[#32384A]">
            <span className="text-[11px] font-mono text-zinc-300 uppercase block font-semibold">Cagnotte</span>
            <span className="text-lg font-mono font-black text-[#D4F932] tabular-nums">{formatEuros(group.totalFines)}</span>
          </div>
        </div>
      </Card>

      {/* Évolution semaine par semaine */}
      <Card title="Semaine par semaine" subtitle="reps du groupe">
        <div className="flex items-end gap-1.5 h-36">
          {group.weekly.map((w) => {
            const h = ((w.pushups + w.squats) / maxWeekly) * 100
            return (
              <div key={w.weekNumber} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
                <span className="text-[9px] font-mono text-zinc-400 tabular-nums mb-1">
                  {formatK(w.pushups + w.squats)}
                </span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-[#4d7a00] to-[#D4F932]"
                  style={{ height: `${Math.max(3, h)}%` }}
                  title={`${w.pushups} pompes • ${w.squats} squats`}
                />
                <span className="text-[10px] font-mono font-bold text-zinc-300 mt-1">S{w.weekNumber}</span>
              </div>
            )
          })}
        </div>
        <div className="flex gap-1.5 mt-1">
          {group.weekly.map((w) => (
            <span key={w.weekNumber} className="flex-1 text-center text-[9px] font-mono text-emerald-300 tabular-nums">
              {Math.round(w.perfectRate * 100)}%
            </span>
          ))}
        </div>
        <p className="text-[10px] text-zinc-500 mt-2">Barres = pompes + squats • % vert = membres à 5/5</p>
      </Card>

      {/* Podiums */}
      <Card title="Podiums">
        <div className="space-y-2">
          <Podium title="Pompes" emoji="💪" ranked={by((r) => r.pushups)} value={(r) => r.pushups.toLocaleString('fr-FR')} currentUserId={currentUserId} />
          <Podium title="Squats" emoji="🦵" ranked={by((r) => r.squats)} value={(r) => r.squats.toLocaleString('fr-FR')} currentUserId={currentUserId} />
          <Podium title="Gainage" emoji="🧱" ranked={by((r) => r.plankSeconds)} value={(r) => formatDuration(r.plankSeconds)} currentUserId={currentUserId} />
        </div>
      </Card>

      {/* Trophées */}
      {awards.length > 0 && (
        <Card title="Les trophées">
          <div className="space-y-2">
            {awards.map((a) => (
              <div key={a.title} className="flex items-center gap-3 rounded-xl bg-[#1C202C] border border-[#32384A] p-3">
                <span className="text-2xl">{a.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-mono font-black uppercase text-zinc-400">{a.title}</p>
                  <p className="text-sm font-extrabold text-white truncate">
                    {a.user.user.avatar} {a.user.user.name}
                  </p>
                  <p className="text-xs text-zinc-300 truncate">{a.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Classement général */}
      <Card title="Classement général" subtitle={`paliers cumulés /${nWeeks * 5}`}>
        <div className="space-y-2">
          {users.map((r) => {
            const me = r.user.id === currentUserId
            return (
              <div
                key={r.user.id}
                className={`rounded-xl p-3 border ${me ? 'bg-[#181C26] border-zinc-500' : 'bg-[#1C202C] border-[#32384A]'}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`font-mono text-sm font-black w-6 text-center ${r.rankOverall === 1 ? 'text-[#D4F932]' : 'text-zinc-400'}`}>
                    #{r.rankOverall}
                  </span>
                  <span className="text-xl">{r.user.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-white truncate">
                      {r.user.name} {me && <span className="text-[10px] font-mono px-1.5 rounded bg-zinc-700 text-zinc-200">Moi</span>}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {r.persona.emoji} {r.persona.title}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-black px-2.5 py-1 rounded-lg bg-[#141720] border border-[#32384A] text-white tabular-nums">
                    {r.points} pts
                  </span>
                </div>
                <div className="flex gap-1 mt-2.5">
                  {r.weeks.map((w) => (
                    <div
                      key={w.weekNumber}
                      title={`S${w.weekNumber} : ${w.tier}/5`}
                      className={`flex-1 h-1.5 rounded-full ${
                        w.tier === 5 ? 'bg-[#D4F932]' : w.tier >= 3 ? 'bg-amber-400' : w.tier > 0 ? 'bg-orange-600' : 'bg-zinc-700'
                      }`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1 mt-2 text-[11px] font-mono text-zinc-300">
                  <span>💪 {r.pushups.toLocaleString('fr-FR')}</span>
                  <span>🦵 {r.squats.toLocaleString('fr-FR')}</span>
                  <span>🧱 {formatDuration(r.plankSeconds)}</span>
                  <span className="text-right">💰 {formatEuros(r.totalFines)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Cagnotte */}
      <Card title="La cagnotte" subtitle="combien doit chacun">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-3xl font-black font-mono text-[#D4F932] tabular-nums">{formatEuros(group.totalFines)}</p>
            <p className="text-xs text-zinc-400 mt-1">
              {formatEuros(group.paidFines)} déjà versés
              {group.totalFines - group.paidFines > 0
                ? ` • ${formatEuros(group.totalFines - group.paidFines)} restants`
                : ' • tout est réglé'}
            </p>
          </div>
          <span className="text-4xl">🐷</span>
        </div>

        {/* Barre d'avancement des règlements */}
        {group.totalFines > 0 && (
          <div className="h-2 rounded-full bg-[#222736] overflow-hidden mt-3 border border-[#32394E]">
            <div
              className="h-full rounded-full bg-[#D4F932] transition-all duration-300"
              style={{ width: `${Math.min(100, (group.paidFines / group.totalFines) * 100)}%` }}
            />
          </div>
        )}

        {/* Détail par membre */}
        <div className="mt-3 space-y-1.5">
          {[...users]
            .sort((a, b) => (b.totalFines - b.paidFines) - (a.totalFines - a.paidFines) || b.totalFines - a.totalFines)
            .map((r) => {
              const remaining = Math.max(0, r.totalFines - r.paidFines)
              const me = r.user.id === currentUserId
              return (
                <div
                  key={r.user.id}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 border ${
                    me ? 'bg-[#181C26] border-zinc-500' : 'bg-[#1C202C] border-[#32384A]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg shrink-0">{r.user.avatar}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-white truncate">
                        {r.user.name}{' '}
                        {me && <span className="text-[10px] font-mono px-1.5 rounded bg-zinc-700 text-zinc-200">Moi</span>}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400">
                        Total : {formatEuros(r.totalFines)}
                        {r.paidFines > 0 && ` • payé : ${formatEuros(r.paidFines)}`}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {remaining > 0 ? (
                      <span className="inline-block font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/40 tabular-nums">
                        Doit {formatEuros(remaining)}
                      </span>
                    ) : r.totalFines > 0 ? (
                      <span className="inline-block font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                        Payé ✓
                      </span>
                    ) : (
                      <span className="inline-block font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                        0 € ✓
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
        </div>

        {topIdea && (
          <div className="mt-3 rounded-xl bg-[#1C202C] border border-[#32384A] p-3">
            <p className="text-[11px] font-mono font-black uppercase text-zinc-400">Idée la plus votée</p>
            <p className="text-sm font-extrabold text-white mt-0.5">{topIdea.title}</p>
            <p className="text-xs text-zinc-400">
              {topIdea.votes.length} vote{topIdea.votes.length > 1 ? 's' : ''}
            </p>
          </div>
        )}
      </Card>

      <p className="text-center text-xs text-zinc-500 pt-4">Merci à tous et à la prochaine 🐮💪</p>

      <div className="pt-2 pb-4">
        <button
          onClick={onOpenCatchUp}
          className="w-full py-3.5 px-4 rounded-2xl bg-[#141720] hover:bg-[#1C202C] border border-[#2B3142] text-zinc-200 text-xs font-mono font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          <CalendarPlus className="w-4 h-4 text-[#D4F932]" />
          Compléter mes semaines passées
        </button>
      </div>
    </div>
  )
}
