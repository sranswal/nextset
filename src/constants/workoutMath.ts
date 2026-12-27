import type { WorkoutHistoryItem } from '@/types/workout'

const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const

export function estimate1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0
  if (!Number.isFinite(reps) || reps <= 1) return Math.round(weightKg * 10) / 10
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export type PRResult = {
  isPR: boolean
  type?: '1RM' | 'weight' | 'reps'
  est1RM: number
  label: string
}

export function checkSetPR(
  weightRaw: string,
  repsRaw: string,
  previous?: { lastWeight?: string; lastReps?: string; pr1?: string },
  priorSetsInSession: { weight: string; reps: string }[] = [],
): PRResult {
  const weight = Number(weightRaw) || 0
  const reps = Number(repsRaw) || 0
  const est = estimate1RM(weight, reps)
  if (reps <= 0) return { isPR: false, est1RM: 0, label: '' }

  // Determine previous best 1RM / weight / reps from prior sessions and earlier sets today
  let best1RM = Number(previous?.pr1) || 0
  let bestWeight = Number(previous?.lastWeight) || 0
  let bestReps = Number(previous?.lastReps) || 0

  if (bestWeight > 0 && bestReps > 0 && best1RM <= 0) {
    best1RM = estimate1RM(bestWeight, bestReps)
  }

  for (const s of priorSetsInSession) {
    const sw = Number(s.weight) || 0
    const sr = Number(s.reps) || 0
    const sEst = estimate1RM(sw, sr)
    if (sEst > best1RM) best1RM = sEst
    if (sw > bestWeight) bestWeight = sw
    if (sr > bestReps) bestReps = sr
  }

  // First time logging this exercise doesn't count as beating a prior PR unless there is prior history
  if (best1RM === 0 && bestWeight === 0 && bestReps === 0) {
    return { isPR: false, est1RM: est, label: '' }
  }

  if (weight > 0 && est > best1RM + 0.2) {
    return {
      isPR: true,
      type: weight > bestWeight ? 'weight' : '1RM',
      est1RM: est,
      label:
        weight > bestWeight
          ? `New PR · ${weight} kg`
          : `New Est. 1RM PR · ${est} kg`,
    }
  }

  if (weight === 0 && reps > bestReps) {
    return {
      isPR: true,
      type: 'reps',
      est1RM: 0,
      label: `New Rep PR · ${reps} reps`,
    }
  }

  return { isPR: false, est1RM: est, label: '' }
}

export type PlateBreakdown = {
  barKg: number
  perSide: number[]
  remainderKg: number
  text: string
}

export function calculatePlates(targetKg: number, barKg = 20): PlateBreakdown {
  if (!Number.isFinite(targetKg) || targetKg <= 0) {
    return {
      barKg,
      perSide: [],
      remainderKg: 0,
      text: `${barKg} kg bar only`,
    }
  }
  if (targetKg < barKg) {
    return {
      barKg,
      perSide: [],
      remainderKg: targetKg,
      text: `Under ${barKg} kg bar — use dumbbells or a lighter bar`,
    }
  }
  let side = (targetKg - barKg) / 2
  const perSide: number[] = []
  for (const plate of PLATES_KG) {
    while (side + 0.001 >= plate) {
      perSide.push(plate)
      side -= plate
    }
  }
  const remainderKg = Math.round(side * 2 * 10) / 10
  const plateStr = perSide.length ? perSide.join(' + ') : 'no plates'
  const text = perSide.length
    ? `${barKg} kg bar + ${plateStr} per side` +
      (remainderKg > 0 ? ` (±${remainderKg} kg)` : '')
    : `${barKg} kg empty bar`
  return { barKg, perSide, remainderKg, text }
}

export type WarmupSet = {
  label: string
  weightKg: number
  reps: number
}

export function buildWarmupRamp(workingKg: number): WarmupSet[] {
  if (!Number.isFinite(workingKg) || workingKg < 30) return []
  const round25 = (v: number) => Math.max(20, Math.round(v / 2.5) * 2.5)
  const w1 = round25(workingKg * 0.5)
  const w2 = round25(workingKg * 0.75)
  return [
    { label: 'Warm-up 1 (50%)', weightKg: w1, reps: 8 },
    { label: 'Warm-up 2 (75%)', weightKg: w2, reps: 4 },
  ]
}

export type TrendPoint = {
  label: string
  weight: number
  est1RM: number
}

export function getExerciseTrend(
  history: WorkoutHistoryItem[],
  exerciseId: string,
  fallbackPerf?: { lastWeight?: string; lastReps?: string; completedAt?: string },
): TrendPoint[] {
  const cutoff = Date.now() - 28 * 86400000
  const points: TrendPoint[] = []
  for (const item of history) {
    const ts = Date.parse(item.completedAt)
    if (!Number.isFinite(ts) || ts < cutoff) continue
    const best = item.exerciseBests?.[exerciseId]
    if (!best) continue
    const d = new Date(ts)
    points.push({
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      weight: best.weight,
      est1RM: best.est1RM,
    })
  }
  if (!points.length && fallbackPerf?.lastWeight) {
    const w = Number(fallbackPerf.lastWeight) || 0
    const r = Number(fallbackPerf.lastReps) || 1
    if (w > 0) {
      points.push({
        label: 'Latest',
        weight: w,
        est1RM: estimate1RM(w, r),
      })
    }
  }
  return points.slice(-8)
}
