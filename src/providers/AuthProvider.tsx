import { useEffect, ReactNode } from 'react'
import { View } from 'react-native'
import { onAuthStateChanged } from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { useAuthStore } from '@/stores/authStore'
import { switchWorkoutAccount } from '@/stores/workoutStore'
import { syncWorkouts } from '@/services/workouts/workoutService'

export function AuthProvider({ children }: { children: ReactNode }) {
  const loading = useAuthStore((s) => s.loading)
  useEffect(() => {
    let stop: (() => void) | undefined
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user && useAuthStore.getState().user?.guest) return
      stop?.()
      switchWorkoutAccount(user?.uid)
      useAuthStore.setState({
        user: user ? { id: user.uid, email: user.email ?? '' } : null,
        loading: false,
      })
      stop = user ? syncWorkouts(user.uid) : undefined
    })
    return () => {
      unsubscribe()
      stop?.()
    }
  }, [])
  return loading ? (
    <View style={{ flex: 1, backgroundColor: '#101112' }} />
  ) : (
    children
  )
}
