import { PROGRAMS } from '@/constants/workouts'
import { EXERCISES } from '@/constants/exercises'
import type { GymBroConfig } from '@/constants/gymbro'
import type { WorkoutTemplate, ExerciseStep } from '@/types/program'
import type { WorkoutHistoryItem } from '@/types/workout'

export const goals = [
  'Build Muscle',
  'Strength',
  'Stay consistent',
  'Lose Fat',
  'Maintain',
  'Athletic',
]
export const levels = ['Beginner', 'Intermediate', 'Advanced']
export type Preferences = {
  avatar?: string
  height?: number
  weight?: number
  name: string
  goal: string
  level: string
  days: number
  minutes: number
  gym: boolean
  voice: boolean
  language?: string
  userGender?: 'male' | 'female' | 'other'
  bro?: GymBroConfig
}
export const defaults: Preferences = {
  name: '',
  goal: 'Stay consistent',
  level: 'Beginner',
  days: 3,
  minutes: 20,
  gym: true,
  voice: false,
}
const library = PROGRAMS.ul_ppl_5_day.workouts
function session(
  id: string,
  name: string,
  ids: string[],
  min: number,
): WorkoutTemplate {
  return {
    id,
    name,
    estimatedDuration: min,
    steps: ids.map((exerciseId) => ({
      type: 'exercise',
      exerciseId,
      sets: 3,
      reps: '8-12',
    })),
  }
}
export function choices(p: Preferences) {
  const ids = p.gym
    ? [
        [
          'leg_press',
          'machine_chest_press',
          'seated_cable_row',
          'leg_curl',
          'lateral_raise',
          'dead_bug',
        ],
        [
          'lat_pulldown',
          'dumbbell_bench_press',
          'walking_lunge',
          'seated_shoulder_press',
          'hammer_curl',
          'standing_calf_raise',
        ],
      ]
    : [
        [
          'air_squat',
          'wall_push',
          'glute_bridge',
          'dead_bug',
          'calf_lift',
          'bird_dog',
        ],
        [
          'reverse_lunge',
          'knee_push',
          'bird_dog',
          'air_squat',
          'glute_bridge',
          'dead_bug',
        ],
      ]
  return [
    ...ids.map((list, i) =>
      session('full_' + i, 'Full body ' + (i ? 'B' : 'A'), list, p.minutes),
    ),
    ...(p.gym ? library : []),
  ]
}
export function plan(
  p: Preferences,
  id: string,
  quick = false,
): WorkoutTemplate {
  const all = choices(p)
  const base = all.find((w) => w.id === id) ?? all[0]
  const minutes = quick ? 10 : p.minutes
  const beginner = p.level === 'Beginner'
  const count = minutes <= 10 ? 2 : minutes <= 20 ? 3 : minutes <= 35 ? 5 : 8
  const maxSets =
    minutes <= 10
      ? 1
      : beginner || minutes <= 20
        ? 2
        : p.level === 'Advanced'
          ? 4
          : 3
  const steps = base.steps
    .filter((step): step is ExerciseStep => step.type === 'exercise')
    .slice(0, count)
    .map((s, i) => {
      const e = EXERCISES[s.exerciseId]
      const unilateral = [
        'bird_dog',
        'dead_bug',
        'reverse_lunge',
        'walking_lunge',
        'bulgarian_split_squat',
      ].includes(s.exerciseId)
      const loaded = e.equipment !== 'bodyweight'
      let reps = s.reps
      if (base.id.startsWith('full_'))
        reps =
          p.goal === 'Strength' && loaded && i < 3 && !beginner
            ? '5-8'
            : p.goal === 'Build Muscle'
              ? '8-12'
              : beginner
                ? '6-8'
                : '10-12'
      if (unilateral && !reps.includes('/')) reps += '/side'
      return { ...s, reps, sets: Math.min(maxSets, s.sets) }
    })
  return {
    ...base,
    name: (quick ? 'Quick · ' : '') + base.name,
    estimatedDuration: minutes,
    steps,
  }
}
export function week(
  history: WorkoutHistoryItem[],
  offset = 0,
  today = new Date(),
) {
  const start = new Date(today)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    return {
      date,
      done: history.some(
        (h) => new Date(h.completedAt).toDateString() === date.toDateString(),
      ),
      today: today.toDateString() === date.toDateString(),
    }
  })
}
export function trainingDays(history: WorkoutHistoryItem[], offset = 0) {
  return week(history, offset).filter((d) => d.done).length
}
export function rotation(p: Preferences) {
  const all = choices(p)
  if (!p.gym || p.days < 4 || p.level === 'Beginner') return all.slice(0, 2)
  return p.days === 4 ? [all[2], all[3], all[0], all[1]] : all.slice(2, 7)
}
