import { choices, rotation, plan, type Preferences } from '@/constants/training'
import type { WorkoutTemplate } from '@/types/program'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { PROGRAMS } from '@/constants/workouts'
import { EXERCISES } from '@/constants/exercises'
import type { Exercise, ExerciseId } from '@/types/exercise'
import { storage } from '@/services/storage/mmkv'
import type { Session, WorkoutHistoryItem } from '@/types/workout'

const zustandStorage = {
  setItem: (name: string, value: string) => {
    storage.set(name, value)
  },
  getItem: (name: string) => {
    const value = storage.getString(name)
    return value ?? null
  },
  removeItem: (name: string) => {
    storage.remove(name)
  },
}

type LoggedSet = {
  weight: string
  reps: string
  completedAt: string
}

type CompletedWorkoutSummary = {
  workoutName: string
  durationMinutes: number
  totalSets: number
  totalExercises: number
  completedAt: string
}

type ExercisePerformance = {
  completedAt?: string
  lastWeight?: string
  lastReps?: string
  pr1?: string
  pr5?: string
  pr8?: string
}

export const getActiveWorkout = (state: WorkoutStore) => {
  if (state.frozen) return state.frozen
  const custom = state.customWorkouts?.find(
    (w) => w.id === state.activeWorkoutId,
  )
  if (custom) {
    return state.quick
      ? {
          ...custom,
          steps: custom.steps
            .slice(0, 2)
            .map((s) => (s.type === 'exercise' ? { ...s, sets: 1 } : s)),
        }
      : custom
  }
  if (state.prefs) return plan(state.prefs, state.activeWorkoutId, state.quick)
  const program = PROGRAMS[state.activeProgramId]
  return program.workouts.find(
    (workout) => workout.id === state.activeWorkoutId,
  )!
}

const getWorkoutExercises = (state: WorkoutStore) =>
  getActiveWorkout(state).steps.filter((step) => step.type === 'exercise')

type WorkoutStore = {
  prefs: Preferences | null
  quick: boolean
  frozen: WorkoutTemplate | null
  localOnly: boolean
  currentExerciseIndex: number
  currentSetNumber: number
  isWorkoutActive: boolean
  isWorkoutComplete: boolean
  isResting: boolean
  restTimeRemaining: number
  restEndTime: number | null
  workoutStartedAt: number | null
  history: WorkoutHistoryItem[]
  lastCompletedWorkout: CompletedWorkoutSummary | null
  loggedSets: { [exerciseId: string]: LoggedSet[] }
  exerciseHistory: { [exerciseId: string]: ExercisePerformance }
  actualExerciseMap: { [plannedExerciseId: string]: ExerciseId }
  customWorkouts: WorkoutTemplate[]
  customExercises: Record<string, Exercise>
  pending: Session[]
  syncMessage: string
  addCustomExercise: (
    name: string,
    equipment?: 'bodyweight' | 'gym',
    variationOf?: string,
  ) => string
  addCustomWorkout: (
    name: string,
    items: { name: string; sets: number; reps: string }[],
  ) => string
  removeCustomWorkout: (id: string) => void
  saveLastNote: (note: string) => void
  startWorkout: (id: string) => void
  logSet: (weight: string, reps: string, restAfterExercise?: boolean) => void
  skipSet: () => void
  skipExercise: () => void
  replaceExercise: (
    plannedExerciseId: string,
    actualExerciseId: ExerciseId,
  ) => void
  resetExerciseReplacement: (plannedExerciseId: string) => void
  nextExercise: () => void
  completeWorkout: () => void
  resetWorkout: () => void
  startRestTimer: (seconds: number) => void
  stopRestTimer: () => void
  tickRestTimer: () => void
  addRestTime: (seconds: number) => void
  activeProgramId: keyof typeof PROGRAMS
  activeWorkoutId: string
  setActiveWorkout: (workoutId: string) => void
  activeSessionId: string | null
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      prefs: null,
      quick: false,
      frozen: null,
      localOnly: false,
      currentExerciseIndex: 0,
      activeProgramId: 'ul_ppl_5_day',
      activeWorkoutId: 'upper_strength',
      setActiveWorkout: (workoutId) =>
        set({
          activeWorkoutId: workoutId,
          currentExerciseIndex: 0,
          currentSetNumber: 1,
          actualExerciseMap: {},
        }),
      currentSetNumber: 1,
      isWorkoutActive: false,
      isWorkoutComplete: false,
      isResting: false,
      restTimeRemaining: 0,
      restEndTime: null,
      workoutStartedAt: null,
      history: [],
      lastCompletedWorkout: null,
      loggedSets: {},
      exerciseHistory: {},
      actualExerciseMap: {},
      customWorkouts: [],
      customExercises: {},
      pending: [],
      syncMessage: '',
      addCustomExercise: (name, equipment = 'gym', variationOf) => {
        const id =
          'cx_' +
          name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 24) +
          '_' +
          Date.now().toString(36)
        const base = variationOf ? EXERCISES[variationOf] : undefined
        const exercise: Exercise = {
          id,
          name: name.trim().slice(0, 50),
          category: base?.category ?? 'core',
          variations: base ? [base.id, ...base.variations] : [],
          equipment: equipment === 'bodyweight' ? 'bodyweight' : 'dumbbell',
        }
        set((state) => ({
          customExercises: { ...(state.customExercises ?? {}), [id]: exercise },
        }))
        return id
      },
      addCustomWorkout: (name, items) => {
        const all = Object.values(EXERCISES)
        const matchExercise = (raw: string): ExerciseId => {
          const q = raw.toLowerCase().trim()
          const exact = all.find((e) => e.name.toLowerCase() === q)
          if (exact) return exact.id
          const custom = Object.values(get().customExercises ?? {}).find(
            (e) => e.name.toLowerCase() === q,
          )
          if (custom) return custom.id
          const partial = all.find(
            (e) =>
              q.includes(e.name.toLowerCase()) ||
              e.name.toLowerCase().includes(q),
          )
          if (partial) return partial.id
          return get().addCustomExercise(
            raw,
            get().prefs?.gym === false ? 'bodyweight' : 'gym',
          )
        }
        const id = 'custom-' + Date.now()
        const steps = items.slice(0, 8).map((item, i) => ({
          id: `${id}-step-${i}`,
          type: 'exercise' as const,
          exerciseId: matchExercise(item.name),
          sets: Math.max(1, Math.min(6, item.sets || 3)),
          reps: item.reps || '8-12',
          restSeconds: 75,
        }))
        const template: WorkoutTemplate = {
          id,
          name: name.trim() || 'Custom Plan',
          estimatedDuration: Math.max(15, steps.length * 8),
          steps,
        }
        set((state) => ({
          customWorkouts: [...(state.customWorkouts ?? []), template],
          activeWorkoutId: id,
          currentExerciseIndex: 0,
          currentSetNumber: 1,
          actualExerciseMap: {},
        }))
        return id
      },
      removeCustomWorkout: (id) =>
        set((state) => ({
          customWorkouts: (state.customWorkouts ?? []).filter(
            (w) => w.id !== id,
          ),
          ...(state.activeWorkoutId === id
            ? { activeWorkoutId: 'upper_strength' }
            : {}),
        })),
      saveLastNote: (note) =>
        set((state) => {
          const last = state.history.at(-1)
          if (!last) return {}
          const clean = note.trim().slice(0, 500)
          if (!clean) return {}
          return {
            history: [
              ...state.history.slice(0, -1),
              { ...last, note: clean },
            ],
            pending: state.pending.map((p) =>
              p.id === last.id ? { ...p, note: clean } : p,
            ),
          }
        }),
      startWorkout: (id) =>
        set({
          activeSessionId: id,
          frozen: getActiveWorkout(get()),
          isResting: false,
          restEndTime: null,
          restTimeRemaining: 0,
          loggedSets: {},
          actualExerciseMap: {},
          currentExerciseIndex: 0,
          currentSetNumber: 1,
          isWorkoutActive: true,
          isWorkoutComplete: false,
          workoutStartedAt: Date.now(),
        }),
      logSet: (weight, reps, restAfterExercise) => {
        const workoutExercise =
          getWorkoutExercises(get())[get().currentExerciseIndex]
        const plannedExerciseId = workoutExercise.exerciseId
        const actualExerciseId =
          get().actualExerciseMap[plannedExerciseId] || plannedExerciseId
        const exercise = EXERCISES[actualExerciseId]
        const currentLogs = get().loggedSets[actualExerciseId] || []
        const currentSet = get().currentSetNumber
        const updatedLogs = [
          ...currentLogs,
          {
            weight,
            reps,
            completedAt: new Date().toISOString(),
          },
        ]
        const totalSets = workoutExercise.sets
        const isLastSet = currentSet >= totalSets
        set((state) => ({
          loggedSets: { ...state.loggedSets, [actualExerciseId]: updatedLogs },
        }))
        if (isLastSet) {
          get().nextExercise()
          if (restAfterExercise && get().isWorkoutActive) {
            const { prefs, quick } = get()
            get().startRestTimer(
              prefs?.goal === 'Strength'
                ? 120
                : prefs?.minutes === 10 || quick
                  ? 45
                  : 75,
            )
          }
          return
        }
        get().startRestTimer(
          get().prefs?.goal === 'Strength'
            ? 120
            : get().prefs?.minutes === 10 || get().quick
              ? 45
              : 75,
        )
        set({
          currentSetNumber: currentSet + 1,
        })
      },
      skipSet: () => {
        const workoutExercise =
          getWorkoutExercises(get())[get().currentExerciseIndex]
        const plannedExerciseId = workoutExercise.exerciseId
        const actualExerciseId =
          get().actualExerciseMap[plannedExerciseId] || plannedExerciseId
        const exercise = EXERCISES[actualExerciseId]
        const currentSet = get().currentSetNumber
        const isLastSet = currentSet >= workoutExercise.sets
        if (isLastSet) {
          get().nextExercise()
          return
        }
        get().startRestTimer(
          get().prefs?.goal === 'Strength'
            ? 120
            : get().prefs?.minutes === 10 || get().quick
              ? 45
              : 75,
        )
        set({
          currentSetNumber: currentSet + 1,
        })
      },
      skipExercise: () => {
        get().nextExercise()
      },
      replaceExercise: (plannedExerciseId, actualExerciseId) =>
        set((state) => ({
          actualExerciseMap: {
            ...state.actualExerciseMap,
            [plannedExerciseId]: actualExerciseId,
          },
        })),
      resetExerciseReplacement: (plannedExerciseId) =>
        set((state) => {
          const updatedMap = {
            ...state.actualExerciseMap,
          }
          delete updatedMap[plannedExerciseId]
          return {
            actualExerciseMap: updatedMap,
          }
        }),
      nextExercise: () => {
        const nextIndex = get().currentExerciseIndex + 1
        const totalExercises = getWorkoutExercises(get()).length
        if (nextIndex >= totalExercises) {
          get().completeWorkout()
          return
        }
        set({
          currentExerciseIndex: nextIndex,
          currentSetNumber: 1,
          isResting: false,
          restTimeRemaining: 0,
          restEndTime: null,
        })
      },
      completeWorkout: () =>
        set((state) => {
          const totalSets = Object.values(state.loggedSets).reduce(
            (acc, sets) => acc + sets.length,
            0,
          )
          const durationMinutes = Math.max(
            1,
            Math.round(
              (Date.now() - (state.workoutStartedAt || Date.now())) / 1000 / 60,
            ),
          )

          const workouts = state.prefs
            ? rotation(state.prefs)
            : PROGRAMS[state.activeProgramId].workouts

          const currentIndex = workouts.findIndex(
            (workout) => workout.id === state.activeWorkoutId,
          )

          const nextWorkoutId =
            workouts[(currentIndex + 1) % workouts.length].id
          const summary = {
            workoutName: getActiveWorkout(state).name,
            durationMinutes: durationMinutes,
            totalSets: totalSets,
            totalExercises: Object.keys(state.loggedSets).length,
            completedAt: new Date().toISOString(),
          }
          if (!state.activeSessionId || !state.isWorkoutActive) return state
          const session: Session = {
            id: state.activeSessionId,
            workoutId: state.activeWorkoutId,
            nextWorkoutId,
            workoutName: summary.workoutName,
            completedAt: summary.completedAt,
            durationMinutes,
            sets: state.loggedSets,
          }
          return {
            isWorkoutComplete: true,
            quick: false,
            frozen: null,
            activeWorkoutId: totalSets ? nextWorkoutId : state.activeWorkoutId,
            isWorkoutActive: false,
            isResting: false,
            restTimeRemaining: 0,
            restEndTime: null,
            lastCompletedWorkout: summary,
            activeSessionId: null,
            ...(totalSets
              ? {
                  ...mergeSessions(state, [session]),
                  pending: state.localOnly ? [] : [...state.pending, session],
                }
              : {}),
          }
        }),
      resetWorkout: () =>
        set({
          frozen: null,
          quick: false,
          currentExerciseIndex: 0,
          currentSetNumber: 1,
          isWorkoutActive: false,
          isWorkoutComplete: false,
          isResting: false,
          restTimeRemaining: 0,
          restEndTime: null,
          workoutStartedAt: null,
          loggedSets: {},
          actualExerciseMap: {},
          activeSessionId: null,
        }),
      startRestTimer: (seconds) => {
        const endTime = Date.now() + seconds * 1000
        set({
          isResting: true,
          restTimeRemaining: seconds,
          restEndTime: endTime,
        })
      },
      stopRestTimer: () =>
        set({
          isResting: false,
          restTimeRemaining: 0,
          restEndTime: null,
        }),
      tickRestTimer: () => {
        const { restEndTime } = get()
        if (!restEndTime) return
        const remaining = Math.max(
          0,
          Math.ceil((restEndTime - Date.now()) / 1000),
        )
        if (remaining <= 0) {
          set({
            isResting: false,
            restTimeRemaining: 0,
            restEndTime: null,
          })
          return
        }
        set({
          restTimeRemaining: remaining,
        })
      },
      addRestTime: (seconds) =>
        set((state) => ({
          restTimeRemaining: state.restTimeRemaining + seconds,

          restEndTime: state.restEndTime
            ? state.restEndTime + seconds * 1000
            : null,
        })),
      activeSessionId: null,
    }),
    {
      name: 'nextset-signed-out',
      skipHydration: true,
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
)
export function resolveExercise(id: string): Exercise | undefined {
  return EXERCISES[id] || useWorkoutStore.getState().customExercises?.[id]
}

export function switchWorkoutAccount(uid?: string, localOnly = false) {
  const persist = useWorkoutStore.persist
  persist.setOptions({ name: 'nextset-signed-out' })
  useWorkoutStore.setState(useWorkoutStore.getInitialState(), true)
  if (!uid) return
  persist.setOptions({
    name: localOnly ? 'nextset-offline-profile' : 'nextset-v1-' + uid,
  })
  void persist.rehydrate()
  useWorkoutStore.setState({ syncMessage: '', localOnly })
}

export function mergeSessions(state: WorkoutStore, sessions: Session[]) {
  const byId = new Map(state.history.map((h) => [h.id, h]))
  const exerciseHistory = { ...state.exerciseHistory }
  for (const item of sessions) {
    if (byId.has(item.id) || typeof item.completedAt !== 'string' || !item.sets)
      continue
    const { id, workoutName, completedAt, durationMinutes, note } = item
    byId.set(id, {
      id,
      workoutName,
      completedAt,
      durationMinutes,
      ...(note ? { note } : {}),
    })
    for (const [key, sets] of Object.entries(item.sets)) {
      if (!Array.isArray(sets)) continue
      const last = sets.at(-1)
      if (last && completedAt > (exerciseHistory[key]?.completedAt ?? '')) {
        exerciseHistory[key] = {
          lastWeight: last.weight,
          lastReps: last.reps,
          completedAt,
        }
      }
    }
  }
  const history = [...byId.values()].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt),
  )
  const latest = sessions.find((i) => i.id === history.at(-1)?.id)
  const restore =
    !state.isWorkoutActive &&
    latest &&
    latest.completedAt > (state.history.at(-1)?.completedAt ?? '') &&
    (state.prefs
      ? choices(state.prefs)
      : PROGRAMS[state.activeProgramId].workouts
    ).some((w) => w.id === latest.nextWorkoutId)
  return {
    history,
    exerciseHistory,
    ...(restore ? { activeWorkoutId: latest.nextWorkoutId } : {}),
  }
}
