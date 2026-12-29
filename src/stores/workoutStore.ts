import { choices, rotation, plan, type Preferences } from '@/constants/training'
import type { WorkoutTemplate } from '@/types/program'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { PROGRAMS } from '@/constants/workouts'
import { EXERCISES } from '@/constants/exercises'
import type { Exercise, ExerciseId } from '@/types/exercise'
import { storage } from '@/services/storage/mmkv'
import type { ExerciseBest, Session, WorkoutHistoryItem } from '@/types/workout'
import { checkSetPR, estimate1RM } from '@/constants/workoutMath'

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
  prs?: string[]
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
  sessionPRs: string[]
  lastSetPR: { exerciseId: string; exerciseName: string; label: string } | null
  barWeightKg: 20 | 15
  handsFree: boolean
  readiness: 'fresh' | 'normal' | 'beat'
  readinessNote: string
  setBarWeightKg: (kg: 20 | 15) => void
  setHandsFree: (enabled: boolean) => void
  setReadiness: (level: 'fresh' | 'normal' | 'beat', note?: string) => void
  adjustCurrentSets: (delta: number) => void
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
  updateExerciseTarget: (
    targetName: string,
    sets?: number,
    reps?: string,
  ) => boolean
  addExerciseToActivePlan: (
    name: string,
    sets?: number,
    reps?: string,
  ) => string
  removeExerciseFromActivePlan: (targetName: string) => boolean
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
      sessionPRs: [],
      lastSetPR: null,
      barWeightKg: 20,
      handsFree: false,
      readiness: 'normal',
      readinessNote: '',
      setBarWeightKg: (barWeightKg) => set({ barWeightKg }),
      setHandsFree: (handsFree) => set({ handsFree }),
      setReadiness: (readiness, readinessNote = '') =>
        set({ readiness, readinessNote }),
      adjustCurrentSets: (delta) =>
        set((state) => {
          if (!state.frozen) return state
          const steps = [...state.frozen.steps]
          const exIndices = steps
            .map((s, idx) => (s.type === 'exercise' ? idx : -1))
            .filter((idx) => idx >= 0)
          const targetIdx = exIndices[state.currentExerciseIndex]
          if (targetIdx === undefined) return state
          const step = steps[targetIdx]
          if (step.type !== 'exercise') return state
          const nextSets = Math.max(
            state.currentSetNumber,
            Math.min(8, step.sets + delta),
          )
          steps[targetIdx] = { ...step, sets: nextSets }
          return { frozen: { ...state.frozen, steps } }
        }),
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
      updateExerciseTarget: (targetName, sets, reps) => {
        const state = get()
        const q = targetName.toLowerCase().trim()
        if (!q) return false
        const active = getActiveWorkout(state)
        const patchStep = (step: WorkoutTemplate['steps'][number]) => {
          if (step.type !== 'exercise') return step
          const mappedId =
            state.actualExerciseMap[step.exerciseId] || step.exerciseId
          const origName = (
            EXERCISES[step.exerciseId]?.name ??
            state.customExercises?.[step.exerciseId]?.name ??
            step.exerciseId
          ).toLowerCase()
          const mappedName = (
            EXERCISES[mappedId]?.name ??
            state.customExercises?.[mappedId]?.name ??
            mappedId
          ).toLowerCase()
          const hit =
            origName === q ||
            origName.includes(q) ||
            q.includes(origName) ||
            mappedName === q ||
            mappedName.includes(q) ||
            q.includes(mappedName)
          if (!hit) return step
          return {
            ...step,
            sets:
              typeof sets === 'number' && Number.isFinite(sets)
                ? Math.max(1, Math.min(8, Math.round(sets)))
                : step.sets,
            reps: reps?.trim() ? reps.trim().slice(0, 16) : step.reps,
          }
        }
        const nextSteps = active.steps.map(patchStep)
        const changed = nextSteps.some((s, i) => s !== active.steps[i])
        if (!changed) return false
        if (state.isWorkoutActive && state.frozen) {
          set({ frozen: { ...state.frozen, steps: nextSteps } })
          return true
        }
        if (active.id.startsWith('custom-')) {
          set({
            customWorkouts: (state.customWorkouts ?? []).map((w) =>
              w.id === active.id ? { ...w, steps: nextSteps } : w,
            ),
          })
          return true
        }
        const id = 'custom-' + Date.now()
        const copy: WorkoutTemplate = {
          ...active,
          id,
          name: active.name.endsWith(' (Custom)')
            ? active.name
            : `${active.name} (Custom)`,
          steps: nextSteps,
        }
        set({
          customWorkouts: [...(state.customWorkouts ?? []), copy],
          activeWorkoutId: id,
        })
        return true
      },
      addExerciseToActivePlan: (name, sets = 3, reps = '8-12') => {
        const clean = name.trim()
        if (!clean) return ''
        const state = get()
        const all = Object.values(EXERCISES)
        const q = clean.toLowerCase()
        const existing =
          all.find((e) => e.name.toLowerCase() === q) ??
          Object.values(state.customExercises ?? {}).find(
            (e) => e.name.toLowerCase() === q,
          ) ??
          all.find(
            (e) =>
              q.includes(e.name.toLowerCase()) ||
              e.name.toLowerCase().includes(q),
          )
        const exerciseId =
          existing?.id ??
          get().addCustomExercise(
            clean,
            state.prefs?.gym === false ? 'bodyweight' : 'gym',
          )
        const active = getActiveWorkout(get())
        const nextSteps: WorkoutTemplate['steps'] = [
          ...active.steps,
          {
            type: 'exercise',
            exerciseId,
            sets: Math.max(1, Math.min(8, Math.round(sets || 3))),
            reps: reps?.trim() ? reps.trim().slice(0, 16) : '8-12',
          },
        ]
        if (state.isWorkoutActive && state.frozen) {
          set({ frozen: { ...state.frozen, steps: nextSteps } })
          return existing?.name ?? clean
        }
        if (active.id.startsWith('custom-')) {
          set({
            customWorkouts: (get().customWorkouts ?? []).map((w) =>
              w.id === active.id ? { ...w, steps: nextSteps } : w,
            ),
          })
          return existing?.name ?? clean
        }
        const id = 'custom-' + Date.now()
        const copy: WorkoutTemplate = {
          ...active,
          id,
          name: active.name.endsWith(' (Custom)')
            ? active.name
            : `${active.name} (Custom)`,
          estimatedDuration: active.estimatedDuration + 5,
          steps: nextSteps,
        }
        set({
          customWorkouts: [...(get().customWorkouts ?? []), copy],
          activeWorkoutId: id,
        })
        return existing?.name ?? clean
      },
      removeExerciseFromActivePlan: (targetName) => {
        const state = get()
        const q = targetName.toLowerCase().trim()
        if (!q) return false
        const active = getActiveWorkout(state)
        const exSteps = active.steps.filter((s) => s.type === 'exercise')
        if (exSteps.length <= 1) return false
        const idx = active.steps.findIndex((step) => {
          if (step.type !== 'exercise') return false
          const mappedId =
            state.actualExerciseMap[step.exerciseId] || step.exerciseId
          const origName = (
            EXERCISES[step.exerciseId]?.name ??
            state.customExercises?.[step.exerciseId]?.name ??
            step.exerciseId
          ).toLowerCase()
          const mappedName = (
            EXERCISES[mappedId]?.name ??
            state.customExercises?.[mappedId]?.name ??
            mappedId
          ).toLowerCase()
          return (
            origName === q ||
            origName.includes(q) ||
            q.includes(origName) ||
            mappedName === q ||
            mappedName.includes(q) ||
            q.includes(mappedName)
          )
        })
        if (idx < 0) return false
        const nextSteps = active.steps.filter((_, i) => i !== idx)
        if (state.isWorkoutActive && state.frozen) {
          const nextIndex = Math.min(
            state.currentExerciseIndex,
            Math.max(0, nextSteps.filter((s) => s.type === 'exercise').length - 1),
          )
          set({
            frozen: { ...state.frozen, steps: nextSteps },
            currentExerciseIndex: nextIndex,
          })
          return true
        }
        if (active.id.startsWith('custom-')) {
          set({
            customWorkouts: (state.customWorkouts ?? []).map((w) =>
              w.id === active.id ? { ...w, steps: nextSteps } : w,
            ),
          })
          return true
        }
        const id = 'custom-' + Date.now()
        const copy: WorkoutTemplate = {
          ...active,
          id,
          name: active.name.endsWith(' (Custom)')
            ? active.name
            : `${active.name} (Custom)`,
          steps: nextSteps,
        }
        set({
          customWorkouts: [...(state.customWorkouts ?? []), copy],
          activeWorkoutId: id,
        })
        return true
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
      startWorkout: (id) => {
        const current = getActiveWorkout(get())
        const readiness = get().readiness
        const autoSwaps: Record<string, ExerciseId> = {
          ...get().actualExerciseMap,
        }
        const adjustedSteps =
          readiness === 'beat'
            ? current.steps.map((step) => {
                if (step.type !== 'exercise') return step
                const ex =
                  EXERCISES[step.exerciseId] ??
                  get().customExercises?.[step.exerciseId]
                const lighter = ex?.variations?.find((v) => {
                  const vex = EXERCISES[v] ?? get().customExercises?.[v]
                  return vex && vex.equipment === 'bodyweight'
                })
                if (lighter && !autoSwaps[step.exerciseId]) {
                  autoSwaps[step.exerciseId] = lighter
                }
                return { ...step, sets: Math.max(1, step.sets - 1) }
              })
            : current.steps
        set({
          activeSessionId: id,
          frozen: { ...current, steps: adjustedSteps },
          isResting: false,
          restEndTime: null,
          restTimeRemaining: 0,
          loggedSets: {},
          actualExerciseMap: autoSwaps,
          sessionPRs: [],
          lastSetPR: null,
          currentExerciseIndex: 0,
          currentSetNumber: 1,
          isWorkoutActive: true,
          isWorkoutComplete: false,
          workoutStartedAt: Date.now(),
        })
      },
      logSet: (weight, reps, restAfterExercise) => {
        const workoutExercise =
          getWorkoutExercises(get())[get().currentExerciseIndex]
        const plannedExerciseId = workoutExercise.exerciseId
        const actualExerciseId =
          get().actualExerciseMap[plannedExerciseId] || plannedExerciseId
        const exercise =
          EXERCISES[actualExerciseId] ??
          get().customExercises?.[actualExerciseId]
        const currentLogs = get().loggedSets[actualExerciseId] || []
        const prCheck = checkSetPR(
          weight,
          reps,
          get().exerciseHistory[actualExerciseId],
          currentLogs,
        )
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
        set((state) => {
          const exName = exercise?.name ?? actualExerciseId
          const nextSessionPRs =
            prCheck.isPR && !state.sessionPRs.includes(exName)
              ? [...state.sessionPRs, exName]
              : state.sessionPRs
          return {
            loggedSets: { ...state.loggedSets, [actualExerciseId]: updatedLogs },
            sessionPRs: nextSessionPRs,
            lastSetPR: prCheck.isPR
              ? {
                  exerciseId: actualExerciseId,
                  exerciseName: exName,
                  label: prCheck.label,
                }
              : null,
          }
        })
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
            ...(state.sessionPRs.length ? { prs: state.sessionPRs } : {}),
          }
          if (!state.activeSessionId || !state.isWorkoutActive) return state
          const session: Session = {
            id: state.activeSessionId,
            workoutId: state.activeWorkoutId,
            nextWorkoutId,
            workoutName: summary.workoutName,
            completedAt: summary.completedAt,
            durationMinutes,
            ...(state.sessionPRs.length ? { prs: state.sessionPRs } : {}),
            sets: state.loggedSets,
          }
          return {
            isWorkoutComplete: true,
            quick: false,
            frozen: null,
            lastSetPR: null,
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
          sessionPRs: [],
          lastSetPR: null,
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
    const { id, workoutName, completedAt, durationMinutes, note, prs } = item
    const exerciseBests: Record<string, ExerciseBest> = {}
    for (const [key, sets] of Object.entries(item.sets)) {
      if (!Array.isArray(sets)) continue
      let bestW = 0
      let bestR = 0
      let best1RM = 0
      for (const s of sets) {
        const sw = Number(s.weight) || 0
        const sr = Number(s.reps) || 0
        const est = estimate1RM(sw, sr)
        if (est >= best1RM) {
          best1RM = est
          bestW = sw
          bestR = sr
        }
      }
      if (bestW > 0 || bestR > 0) {
        exerciseBests[key] = { weight: bestW, reps: bestR, est1RM: best1RM }
      }
      const last = sets.at(-1)
      const prevBest = Number(exerciseHistory[key]?.pr1) || 0
      if (last && completedAt > (exerciseHistory[key]?.completedAt ?? '')) {
        exerciseHistory[key] = {
          lastWeight: last.weight,
          lastReps: last.reps,
          pr1: String(Math.max(prevBest, best1RM) || ''),
          completedAt,
        }
      } else if (best1RM > prevBest) {
        exerciseHistory[key] = {
          ...exerciseHistory[key],
          pr1: String(best1RM),
        }
      }
    }
    byId.set(id, {
      id,
      workoutName,
      completedAt,
      durationMinutes,
      ...(note ? { note } : {}),
      ...(prs?.length ? { prs } : {}),
      ...(Object.keys(exerciseBests).length ? { exerciseBests } : {}),
    })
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
