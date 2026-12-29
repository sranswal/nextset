type WebUser = {
  uid: string
  email: string
  getIdToken: () => Promise<string>
}

let currentUser: WebUser | null = null
const listeners = new Set<(user: WebUser | null) => void>()

function notify() {
  listeners.forEach((fn) => fn(currentUser))
}

function seedDemoAccount(uid: string) {
  const key = 'nextset-v1-' + uid
  try {
    const existingRaw = globalThis.localStorage?.getItem(key)
    if (existingRaw) {
      try {
        const existing = JSON.parse(existingRaw)
        if (existing?.state?.history?.some((h: { exerciseBests?: unknown }) => h?.exerciseBests)) {
          return
        }
      } catch {}
    }
    const now = Date.now()
    const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString()
    const payload = {
      state: {
        prefs: {
          name: 'Shubham',
          goal: 'Build Muscle',
          level: 'Intermediate',
          days: 4,
          minutes: 30,
          gym: true,
          voice: true,
          language: 'hi-IN',
          bro: {
            broName: 'Kabir',
            broGender: 'male',
            broPersonality: 'roast',
            broTier: 'stronger',
            broAvatar: 'avatar_1',
          },
        },
        quick: false,
        frozen: null,
        localOnly: false,
        currentExerciseIndex: 0,
        activeProgramId: 'ul_ppl_5_day',
        activeWorkoutId: 'upper_strength',
        currentSetNumber: 1,
        isWorkoutActive: false,
        isWorkoutComplete: false,
        isResting: false,
        restTimeRemaining: 0,
        restEndTime: null,
        workoutStartedAt: null,
        history: [
          {
            id: 'seed-1',
            workoutName: 'Full body A',
            completedAt: daysAgo(23),
            durationMinutes: 28,
            exerciseBests: {
              leg_press: { weight: 70, reps: 10, est1RM: 93.3 },
              machine_chest_press: { weight: 45, reps: 10, est1RM: 60.0 },
              seated_cable_row: { weight: 40, reps: 10, est1RM: 53.3 },
            },
          },
          {
            id: 'seed-2',
            workoutName: 'Full body B',
            completedAt: daysAgo(20),
            durationMinutes: 30,
            exerciseBests: {
              leg_press: { weight: 75, reps: 10, est1RM: 100.0 },
              machine_chest_press: { weight: 50, reps: 8, est1RM: 63.3 },
              seated_cable_row: { weight: 45, reps: 9, est1RM: 58.5 },
            },
          },
          {
            id: 'seed-3',
            workoutName: 'Lower Body',
            completedAt: daysAgo(16),
            durationMinutes: 32,
            exerciseBests: {
              leg_press: { weight: 80, reps: 10, est1RM: 106.7 },
              seated_cable_row: { weight: 45, reps: 12, est1RM: 63.0 },
            },
          },
          {
            id: 'seed-4',
            workoutName: 'Upper Push',
            completedAt: daysAgo(12),
            durationMinutes: 29,
            exerciseBests: {
              machine_chest_press: { weight: 52.5, reps: 10, est1RM: 70.0 },
              seated_cable_row: { weight: 50, reps: 10, est1RM: 66.7 },
            },
          },
          {
            id: 'seed-5',
            workoutName: 'Lower Body',
            completedAt: daysAgo(8),
            durationMinutes: 33,
            exerciseBests: {
              leg_press: { weight: 85, reps: 10, est1RM: 113.3 },
              machine_chest_press: { weight: 55, reps: 10, est1RM: 73.3 },
            },
          },
          {
            id: 'seed-6',
            workoutName: 'Upper Strength',
            completedAt: daysAgo(4),
            durationMinutes: 31,
            note: 'Left knee felt slightly tight on the last set of leg press.',
            exerciseBests: {
              leg_press: { weight: 90, reps: 10, est1RM: 120.0 },
              machine_chest_press: { weight: 57.5, reps: 10, est1RM: 76.7 },
              seated_cable_row: { weight: 52.5, reps: 10, est1RM: 70.0 },
            },
          },
          {
            id: 'seed-7',
            workoutName: 'Full body A',
            completedAt: daysAgo(1),
            durationMinutes: 28,
            note: 'Shoulder felt strong, ready to bump press next session.',
            exerciseBests: {
              leg_press: { weight: 95, reps: 12, est1RM: 133.0 },
              machine_chest_press: { weight: 60, reps: 10, est1RM: 80.0 },
              seated_cable_row: { weight: 55, reps: 10, est1RM: 73.3 },
            },
          },
        ],
        lastCompletedWorkout: null,
        loggedSets: {},
        exerciseHistory: {
          leg_press: { lastWeight: '95', lastReps: '12', pr1: '133', completedAt: daysAgo(1) },
          machine_chest_press: { lastWeight: '60', lastReps: '10', pr1: '80', completedAt: daysAgo(1) },
          seated_cable_row: { lastWeight: '55', lastReps: '10', pr1: '73.3', completedAt: daysAgo(1) },
        },
        actualExerciseMap: {},
        customWorkouts: [],
        customExercises: {},
        pending: [],
        syncMessage: '',
        activeSessionId: null,
      },
      version: 0,
    }
    globalThis.localStorage?.setItem(key, JSON.stringify(payload))
  } catch {}
}

export function getAuth() {
  return {
    get currentUser() {
      return currentUser
    },
  }
}

export function onAuthStateChanged(_auth: unknown, cb: (user: WebUser | null) => void) {
  listeners.add(cb)
  cb(currentUser)
  return () => {
    listeners.delete(cb)
  }
}

export async function signInWithEmailAndPassword(_auth: unknown, email: string, password: string) {
  const isDemo = email === '__demo__'
  const res = await fetch('/demo/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(isDemo ? { demo: true } : { email, password }),
  })
  const data = await res.json()
  if (!res.ok || !data.idToken) {
    throw Error(data.error || 'Sign in failed.')
  }
  if (isDemo) {
    seedDemoAccount(data.uid)
  }
  currentUser = {
    uid: data.uid,
    email: data.email,
    getIdToken: async () => data.idToken,
  }
  notify()
  return { user: currentUser }
}

export async function createUserWithEmailAndPassword(_auth: unknown, email: string, password: string) {
  return signInWithEmailAndPassword(_auth, email, password)
}

export async function sendPasswordResetEmail() {}

export async function signOut() {
  currentUser = null
  notify()
}

export async function deleteUser() {
  currentUser = null
  notify()
}

export class GoogleAuthProvider {
  static credential() {
    return {}
  }
}

export async function signInWithCredential() {
  throw Error('Google Sign-In is only available on mobile.')
}
