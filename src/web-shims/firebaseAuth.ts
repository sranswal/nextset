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
    if (globalThis.localStorage?.getItem(key)) return
    const now = Date.now()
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
            workoutName: 'Lower Body',
            completedAt: new Date(now - 2 * 86400000).toISOString(),
            durationMinutes: 31,
            note: 'Left knee felt slightly tight on the last set of leg press.',
          },
          {
            id: 'seed-2',
            workoutName: 'Upper Push',
            completedAt: new Date(now - 1 * 86400000).toISOString(),
            durationMinutes: 27,
            note: 'Shoulder felt strong, ready to bump bench press.',
          },
        ],
        lastCompletedWorkout: null,
        loggedSets: {},
        exerciseHistory: {
          leg_press: { lastWeight: '85', lastReps: '10', completedAt: new Date(now - 2 * 86400000).toISOString() },
          bench_press: { lastWeight: '60', lastReps: '8', completedAt: new Date(now - 1 * 86400000).toISOString() },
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
  const res = await fetch('/demo/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json()
  if (!res.ok || !data.idToken) {
    throw Error(data.error || 'Sign in failed.')
  }
  if (data.email === 'shubhamgivesdemo@gmail.com') {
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
