import type { DailyEntry, UserProfile, WeekDefinition, WeeklySettlement } from '../types'
import { calculateWeekScore } from './calculator'
import { WEEKLY_TARGETS } from './challengeConstants'

// ------------------------------------------------------------------------------
// Récapitulatif de fin de challenge (Wrapped perso + récap du groupe)
// ------------------------------------------------------------------------------

export interface WeekStat {
  weekNumber: number
  pushups: number
  squats: number
  plankSeconds: number
  tier: number
  /** Amende retenue : celle votée au bilan si elle existe, sinon celle calculée */
  fine: number
  voted: boolean
}

export interface UserRecap {
  user: UserProfile
  pushups: number
  squats: number
  plankSeconds: number
  activeDays: number
  totalDays: number
  longestStreak: number
  bestDay?: { date: string; pushups: number; squats: number; plankSeconds: number }
  weeks: WeekStat[]
  perfectWeeks: number
  /** Somme des paliers sur toutes les semaines (max 5 × nb semaines) */
  points: number
  bestWeek?: WeekStat
  totalFines: number
  paidFines: number
  favoriteWeekday?: string
  /** Exercice le plus réussi par rapport à l'objectif */
  strongest: 'pushups' | 'squats' | 'plank'
  persona: { emoji: string; title: string; description: string }
  rankOverall: number
  rankPushups: number
  rankSquats: number
  rankPlank: number
}

export interface GroupRecap {
  users: UserRecap[] // triés par classement général
  pushups: number
  squats: number
  plankSeconds: number
  activeDays: number
  totalFines: number
  paidFines: number
  perfectWeeks: number
  weekly: { weekNumber: number; pushups: number; squats: number; plankSeconds: number; perfectRate: number }[]
}

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

function dayIndex(date: string): number {
  return Math.round(Date.parse(date + 'T12:00:00Z') / 86400000)
}

function computePersona(r: Omit<UserRecap, 'persona' | 'rankOverall' | 'rankPushups' | 'rankSquats' | 'rankPlank'>) {
  const nWeeks = r.weeks.length || 1
  const regularity = r.totalDays ? r.activeDays / r.totalDays : 0
  if (r.perfectWeeks === nWeeks)
    return { emoji: '🏆', title: 'La Machine', description: 'Toutes les semaines à 5/5. Zéro centime pour la cagnotte, respect total.' }
  if (regularity >= 0.75)
    return { emoji: '🕰️', title: "L'Horloge Suisse", description: 'Présent presque tous les jours. La régularité, c’est ton super-pouvoir.' }
  if (r.longestStreak >= 14)
    return { emoji: '🔥', title: 'Le Marathonien', description: `${r.longestStreak} jours d’affilée sans lâcher. Une série de légende.` }
  if (r.strongest === 'plank' && r.plankSeconds > 0)
    return { emoji: '🧱', title: 'Le Mur de Béton', description: 'Le gainage, c’est ton terrain de jeu. Inébranlable.' }
  if (r.strongest === 'squats' && r.squats > 0)
    return { emoji: '🦵', title: 'Les Cuisses d’Acier', description: 'Les squats n’ont aucun secret pour toi.' }
  if (r.strongest === 'pushups' && r.pushups > 0)
    return { emoji: '💪', title: 'Le Pec Master', description: 'Les pompes, c’est ta signature.' }
  if (r.totalFines > 0)
    return { emoji: '💸', title: 'Le Mécène', description: 'Grâce à toi, la cagnotte a de beaux jours devant elle. Merci pour ta générosité !' }
  return { emoji: '🐮', title: 'Le Mooscle en devenir', description: 'Le meilleur reste à venir. Rendez-vous au prochain challenge !' }
}

export function buildRecap(
  users: UserProfile[],
  entries: DailyEntry[],
  settlements: WeeklySettlement[],
  weeks: WeekDefinition[],
  today: string
): GroupRecap {
  const countedWeeks = weeks.filter((w) => !w.isFuture)
  const lastDay = countedWeeks.length ? countedWeeks[countedWeeks.length - 1].endDate : today
  const firstDay = weeks[0]?.startDate ?? today
  const until = today < lastDay ? today : lastDay
  const totalDays = Math.max(0, dayIndex(until) - dayIndex(firstDay) + 1)

  const base = users.map((user) => {
    const mine = entries
      .filter((e) => e.userId === user.id && e.date >= firstDay && e.date <= lastDay)
      .sort((a, b) => a.date.localeCompare(b.date))
    const active = mine.filter((e) => e.pushups + e.squats + e.plankSeconds > 0)

    const pushups = mine.reduce((a, e) => a + e.pushups, 0)
    const squats = mine.reduce((a, e) => a + e.squats, 0)
    const plankSeconds = mine.reduce((a, e) => a + e.plankSeconds, 0)

    // Plus longue série de jours consécutifs actifs
    let longestStreak = 0
    let streak = 0
    let prev = -999
    for (const e of active) {
      const d = dayIndex(e.date)
      streak = d === prev + 1 ? streak + 1 : 1
      longestStreak = Math.max(longestStreak, streak)
      prev = d
    }

    // Meilleure journée (volume pompes + squats, puis gainage)
    const bestEntry = [...active].sort(
      (a, b) => b.pushups + b.squats - (a.pushups + a.squats) || b.plankSeconds - a.plankSeconds
    )[0]

    // Jour de la semaine préféré
    const byWeekday = new Array(7).fill(0)
    for (const e of active) byWeekday[new Date(e.date + 'T12:00:00Z').getUTCDay()] += e.pushups + e.squats + e.plankSeconds / 6
    const favIdx = byWeekday.indexOf(Math.max(...byWeekday))

    const weekStats: WeekStat[] = countedWeeks.map((w) => {
      const we = mine.filter((e) => e.date >= w.startDate && e.date <= w.endDate)
      const p = we.reduce((a, e) => a + e.pushups, 0)
      const s = we.reduce((a, e) => a + e.squats, 0)
      const g = we.reduce((a, e) => a + e.plankSeconds, 0)
      const score = calculateWeekScore(p, s, g)
      const settlement = settlements.find((x) => x.userId === user.id && x.weekNumber === w.weekNumber)
      return {
        weekNumber: w.weekNumber,
        pushups: p,
        squats: s,
        plankSeconds: g,
        tier: settlement?.score ?? score.finalTier,
        fine: settlement ? settlement.fineAmount : score.fineAmount,
        voted: Boolean(settlement),
      }
    })

    const bestWeek = [...weekStats].sort(
      (a, b) => b.tier - a.tier || b.pushups + b.squats - (a.pushups + a.squats)
    )[0]

    const ratios = {
      pushups: pushups / (WEEKLY_TARGETS.pushups * (countedWeeks.length || 1)),
      squats: squats / (WEEKLY_TARGETS.squats * (countedWeeks.length || 1)),
      plank: plankSeconds / (WEEKLY_TARGETS.plankSeconds * (countedWeeks.length || 1)),
    }
    const strongest = (Object.keys(ratios) as (keyof typeof ratios)[]).sort((a, b) => ratios[b] - ratios[a])[0]

    const paidFines = settlements
      .filter((x) => x.userId === user.id && x.isPaid)
      .reduce((a, x) => a + x.fineAmount, 0)

    const r = {
      user,
      pushups,
      squats,
      plankSeconds,
      activeDays: active.length,
      totalDays,
      longestStreak,
      bestDay: bestEntry
        ? { date: bestEntry.date, pushups: bestEntry.pushups, squats: bestEntry.squats, plankSeconds: bestEntry.plankSeconds }
        : undefined,
      weeks: weekStats,
      perfectWeeks: weekStats.filter((w) => w.tier === 5).length,
      points: weekStats.reduce((a, w) => a + w.tier, 0),
      bestWeek,
      totalFines: weekStats.reduce((a, w) => a + w.fine, 0),
      paidFines,
      favoriteWeekday: active.length ? WEEKDAYS[favIdx] : undefined,
      strongest,
    }
    return { ...r, persona: computePersona(r) }
  })

  const rankBy = (key: (r: (typeof base)[number]) => number) => {
    const sorted = [...base].sort((a, b) => key(b) - key(a))
    return (id: string) => {
      const v = key(base.find((x) => x.user.id === id)!)
      return sorted.findIndex((x) => key(x) === v) + 1
    }
  }
  const overallKey = (r: (typeof base)[number]) => r.points * 1e7 + r.pushups + r.squats + r.plankSeconds / 6
  const rOverall = rankBy(overallKey)
  const rP = rankBy((r) => r.pushups)
  const rS = rankBy((r) => r.squats)
  const rG = rankBy((r) => r.plankSeconds)

  const recaps: UserRecap[] = base
    .map((r) => ({
      ...r,
      rankOverall: rOverall(r.user.id),
      rankPushups: rP(r.user.id),
      rankSquats: rS(r.user.id),
      rankPlank: rG(r.user.id),
    }))
    .sort((a, b) => a.rankOverall - b.rankOverall || overallKey(b) - overallKey(a))

  const weekly = countedWeeks.map((w, i) => {
    const per = recaps.map((r) => r.weeks[i])
    return {
      weekNumber: w.weekNumber,
      pushups: per.reduce((a, x) => a + x.pushups, 0),
      squats: per.reduce((a, x) => a + x.squats, 0),
      plankSeconds: per.reduce((a, x) => a + x.plankSeconds, 0),
      perfectRate: per.length ? per.filter((x) => x.tier === 5).length / per.length : 0,
    }
  })

  return {
    users: recaps,
    pushups: recaps.reduce((a, r) => a + r.pushups, 0),
    squats: recaps.reduce((a, r) => a + r.squats, 0),
    plankSeconds: recaps.reduce((a, r) => a + r.plankSeconds, 0),
    activeDays: recaps.reduce((a, r) => a + r.activeDays, 0),
    totalFines: recaps.reduce((a, r) => a + r.totalFines, 0),
    paidFines: recaps.reduce((a, r) => a + r.paidFines, 0),
    perfectWeeks: recaps.reduce((a, r) => a + r.perfectWeeks, 0),
    weekly,
  }
}

// --- Petites équivalences fun ---------------------------------------------------

/** Une pompe ≈ 45 kg soulevés (≈ 64 % du poids du corps) */
export const tonnesLifted = (pushups: number) => Math.round((pushups * 45) / 100) / 10
/** Un squat ≈ 50 cm de dénivelé ; Tour Eiffel = 330 m */
export const eiffelTowers = (squats: number) => Math.round(((squats * 0.5) / 330) * 10) / 10
/** Un épisode de série ≈ 22 min */
export const episodes = (plankSeconds: number) => Math.round((plankSeconds / (22 * 60)) * 10) / 10

export function formatLongDate(date: string): string {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(date + 'T12:00:00Z')
  )
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h === 0) return `${m} min`
  return `${h} h ${m.toString().padStart(2, '0')}`
}

export function formatEuros(n: number): string {
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`
}
