import { View, Text } from 'react-native'
import { router } from 'expo-router'
import {
  Page,
  Head,
  Icon,
  Logo,
  Action,
  Round,
  Tap,
  Plates,
  c,
  s,
} from '@/components/Kit'
import {
  useWorkoutStore as store,
  getActiveWorkout,
  resolveExercise,
} from '@/stores/workoutStore'
import { useAuthStore } from '@/stores/authStore'
import { EXERCISES } from '@/constants/exercises'
import { week } from '@/constants/training'
import { newSessionId } from '@/services/workouts/workoutService'
import { useEffect, useState } from 'react'

export default function Home() {
  const state = store(),
    user = useAuthStore((s) => s.user),
    p = state.prefs
  const [, refresh] = useState(0)
  useEffect(() => {
    const t = setInterval(() => refresh(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  if (!user || !p) return null
  const current = getActiveWorkout(state)
  const exercises = current.steps.filter((item) => item.type === 'exercise')
  const dates = week(state.history),
    count = dates.filter((d) => d.done).length
  const active = state.isWorkoutActive
  function begin(quick = false) {
    if (!user) return
    if (!store.getState().isWorkoutActive) {
      store.setState({ quick })
      state.startWorkout(
        user.guest ? 'local-' + Date.now() : newSessionId(user.id),
      )
    }
    router.push('/workout')
  }
  const hour = new Date().getHours()
  return (
    <Page tab>
      <View style={s.between}>
        <Logo />
        <Round
          label="My profile"
          name="person-outline"
          onPress={() => router.push('/profile')}
        />
      </View>
      <View style={{ gap: 8 }}>
        <Text style={[s.small, { color: c.primary }]}>
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
        <Head style={{ fontSize: 39, lineHeight: 42 }}>
          Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'},{' '}
          {p.name.split(' ')[0]}.
        </Head>
      </View>
      <View
        style={[s.card, { backgroundColor: c.primary, padding: 20, gap: 11 }]}
      >
        <View style={{ position: 'absolute', right: -70, top: -28 }}>
          <Plates size={229} />
        </View>
        <Text style={[s.small, { color: '#363D21' }]}>
          {active ? 'In progress' : 'Today’s workout'}
        </Text>
        <Head
          style={{
            color: c.background,
            fontSize: 42,
            lineHeight: 42,
            maxWidth: '62%',
          }}
        >
          {current.name}
        </Head>
        <Text style={{ color: c.background, fontFamily: 'Bold', fontSize: 13 }}>
          {active
            ? 'Set ' + state.currentSetNumber
            : current.estimatedDuration + ' min'}{' '}
          · {exercises.length} exercises
        </Text>
        <Tap
          style={{
            ...s.between,
            paddingHorizontal: 18,
            backgroundColor: c.background,
            height: 54,
            borderRadius: 16,
            marginTop: 7,
          }}
          onPress={() => begin()}
        >
          <Text style={[s.sub, { fontSize: 16 }]}>
            {active ? 'Resume workout' : 'Start workout'}
          </Text>
          <Icon name="arrow-forward" color={c.primary} />
        </Tap>
      </View>
      {!active && (
        <View style={[s.row, { gap: 8 }]}>
          {[false, true].map((quick) => (
            <Tap
              key={String(quick)}
              onPress={() =>
                quick ? begin(true) : router.push('/workout-selector')
              }
              style={{
                ...s.row,
                gap: 6,
                borderRadius: 16,
                backgroundColor: c.surface2,
                flex: 1,
                justifyContent: 'center',
                minHeight: 50,
              }}
            >
              <Icon
                name={quick ? 'flash-outline' : 'swap-horizontal'}
                color={c.lilac}
                size={18}
              />
              <Text style={{ color: c.text, fontSize: 13, fontFamily: 'Bold' }}>
                {quick ? '10 min quick start' : 'Change workout'}
              </Text>
            </Tap>
          ))}
        </View>
      )}
      <Tap style={s.card} onPress={() => router.push('/analytics')}>
        <View style={s.between}>
          <Text style={s.sub}>This week</Text>
          <Text style={[s.sub, { color: c.primary, fontSize: 15 }]}>
            {count} / {p.days} days
          </Text>
        </View>
        <View style={s.between}>
          {dates.map(({ date, done, today }, i) => (
            <View key={i} style={{ flex: 1, gap: 8, alignItems: 'center' }}>
              <Text
                style={{
                  color: today ? c.text : c.textMuted,
                  fontFamily: 'Bold',
                  fontSize: 12,
                }}
              >
                {'MTWTFSS'[i]}
              </Text>
              <View
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: done ? c.primary : c.surface2,
                  borderWidth: 1,
                  borderColor: today ? c.primary : 'transparent',
                }}
              >
                {done ? (
                  <Icon name="checkmark" color={c.background} size={18} />
                ) : (
                  <Text
                    style={{
                      fontFamily: 'Bold',
                      fontSize: 12,
                      color: today ? c.primary : c.textMuted,
                    }}
                  >
                    {date.getDate()}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>
        <Text style={s.body}>
          {count >= p.days
            ? 'Weekly goal reached. Enjoy your recovery.'
            : count
              ? 'Every training day counts. Rest days are yours.'
              : 'Your first set starts the week.'}
        </Text>
      </Tap>
      {!!(state.pending.length || state.syncMessage) && (
        <Text style={s.body}>
          {state.syncMessage || 'Saved here · waiting for sync'}
        </Text>
      )}
      <View style={s.between}>
        <Text style={s.sub}>Session plan</Text>
        <Icon
          name={p.voice ? 'volume-high-outline' : 'volume-mute-outline'}
          color={c.textMuted}
        />
      </View>
      {exercises.map((item, i) => (
        <View key={i} style={s.row}>
          <Text style={[s.small, { color: c.lilac }]}>0{i + 1}</Text>
          <Text style={[s.sub, { fontSize: 15, flex: 1 }]}>
            {resolveExercise(
              state.actualExerciseMap[item.exerciseId] || item.exerciseId,
            )?.name ?? item.exerciseId}
          </Text>
          <Text style={s.body}>
            {item.sets} × {item.reps}
          </Text>
        </View>
      ))}
    </Page>
  )
}
