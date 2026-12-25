import { View, Text } from 'react-native'
import { router } from 'expo-router'
import { Page, Head, Round, Icon, Tap, c, s } from '@/components/Kit'
import { useWorkoutStore as store } from '@/stores/workoutStore'
import { choices, plan } from '@/constants/training'
import { EXERCISES } from '@/constants/exercises'
export default function Library() {
  const { prefs, activeWorkoutId, setActiveWorkout, isWorkoutActive } = store()
  if (!prefs) return null
  return (
    <Page>
      <View style={s.between}>
        <Round name="arrow-back" label="Back" onPress={() => router.back()} />
        <Text style={s.small}>{prefs.minutes} minute plan</Text>
      </View>
      <Head>Choose a workout</Head>
      {isWorkoutActive && (
        <Text style={s.body}>Finish your active workout before switching.</Text>
      )}
      {choices(prefs).map((w) => {
        const items = plan(prefs, w.id).steps.filter(
          (s) => s.type === 'exercise',
        )
        return (
          <Tap
            key={w.id}
            disabled={isWorkoutActive}
            style={{
              ...s.card,
              borderWidth: 1,
              borderColor: activeWorkoutId === w.id ? c.primary : c.surface,
            }}
            onPress={() => {
              setActiveWorkout(w.id)
              router.back()
            }}
          >
            <View style={s.between}>
              <Text style={s.sub}>{w.name}</Text>
              <Icon
                name={
                  activeWorkoutId === w.id
                    ? 'checkmark-circle'
                    : 'arrow-forward'
                }
                color={c.primary}
              />
            </View>
            <Text style={s.body}>
              {items.map((e) => EXERCISES[e.exerciseId]?.name).join(' · ')}
            </Text>
            <Text style={[s.small, { color: c.lilac }]}>
              {items.length} exercises /{' '}
              {items.reduce((sum, e) => sum + e.sets, 0)} sets
            </Text>
          </Tap>
        )
      })}
    </Page>
  )
}
