import { Stack } from 'expo-router'
import { useWorkoutStore } from '@/stores/workoutStore'
export default function Layout() {
  const prefs = useWorkoutStore((s) => s.prefs)
  return (
    <Stack
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="onboarding" />
      <Stack.Protected guard={!!prefs}>
        {[
          '(tabs)',
          'workout',
          'summary',
          'edit-profile',
          'edit-bro',
          'workout-selector',
        ].map((name) => (
          <Stack.Screen key={name} name={name} />
        ))}
      </Stack.Protected>
    </Stack>
  )
}
