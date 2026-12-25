import { AppState } from 'react-native'
import { doc, onSnapshot, setDoc } from '@react-native-firebase/firestore'
import { sessionsRef } from '../firebase/client'
import { useWorkoutStore as store, mergeSessions } from '@/stores/workoutStore'
import type { Session } from '@/types/workout'

export const newSessionId = (uid: string) => doc(sessionsRef(uid)).id

export function syncWorkouts(uid: string) {
  const ref = sessionsRef(uid)
  let stopped = false
  let readingFailed = false
  let writingFailed = false
  const sending = new Set<string>()
  const message = () =>
    store.setState({
      syncMessage: writingFailed
        ? 'Saved on phone. Upload failed. Reopen the app to retry.'
        : readingFailed
          ? 'Cloud history unavailable. Reopen the app to retry.'
          : '',
    })
  const flush = () => {
    for (const item of store.getState().pending) {
      if (sending.has(item.id)) continue
      sending.add(item.id)
      setDoc(doc(ref, item.id), item)
        .then(() => {
          if (stopped) return
          store.setState((s) => ({
            pending: s.pending.filter((p) => p.id !== item.id),
          }))
          if (!store.getState().pending.length) {
            writingFailed = false
            message()
          }
        })
        .catch(() => {
          if (!stopped) {
            writingFailed = true
            message()
          }
        })
        .finally(() => sending.delete(item.id))
    }
  }
  const unwatch = store.subscribe((state, prev) => {
    if (state.pending !== prev.pending) flush()
  })
  const foreground = AppState.addEventListener('change', (state) => {
    if (state === 'active') flush()
  })
  flush()
  const unsubscribe = onSnapshot(
    ref,
    (snap) => {
      if (stopped) return
      const sessions = snap.docs.map(
        (d) => ({ ...d.data(), id: d.id }) as Session,
      )
      store.setState((state) => mergeSessions(state, sessions))
    },
    () => {
      if (!stopped) {
        readingFailed = true
        message()
      }
    },
  )
  return () => {
    stopped = true
    unwatch()
    foreground.remove()
    unsubscribe()
  }
}
