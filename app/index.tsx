import { View } from 'react-native'
import { useWorkoutStore } from '@/stores/workoutStore'
import { Redirect } from 'expo-router'

import { useAuthStore } from '@/stores/authStore'

export default function Index() {
  const prefs = useWorkoutStore((s) => s.prefs)
  const user = useAuthStore((state) => state.user)

  const loading = useAuthStore((state) => state.loading)

  if (loading) {
    return <View style={{ flex: 1, backgroundColor: '#101112' }} />
  }

  if (!user) {
    return <Redirect href="/(public)/login" />
  }

  if (!prefs) return <Redirect href="/(protected)/onboarding" />
  return <Redirect href="/(protected)/home" />
}
