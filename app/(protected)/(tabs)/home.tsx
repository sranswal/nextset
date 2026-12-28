import { Image, View, Text } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { AVATARS, AVATAR_IDS } from '@/constants/avatars'
import { resolveBro } from '@/constants/gymbro'
import { GymBroAvatar } from '@/components/GymBroAvatar'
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
import { smartRotationStatus, week } from '@/constants/training'
import { newSessionId } from '@/services/workouts/workoutService'
import { useEffect, useRef, useState } from 'react'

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
  const rotationInfo = smartRotationStatus(state.history, p)
  const active = state.isWorkoutActive
  const [checkingReadiness, setCheckingReadiness] = useState(false)
  const readinessSeq = useRef(0)

  async function pickReadiness(level: 'fresh' | 'normal' | 'beat') {
    const seq = ++readinessSeq.current
    const fallback =
      level === 'beat'
        ? 'Trimmed 1 set per lift & queued lighter variations — move clean today.'
        : level === 'fresh'
          ? 'Feeling fresh! Aim for +2.5 kg or 1 extra rep on your top sets.'
          : 'Normal readiness — full planned sets & weights active.'
    state.setReadiness(level, fallback)
    if (level === 'normal') {
      setCheckingReadiness(false)
      return
    }
    const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
      | string
      | undefined
    if (!voiceEndpoint) return
    const endpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/readiness')
    setCheckingReadiness(true)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          readiness: level,
          workoutName: current.name,
          exercises: exercises.map(
            (e) => resolveExercise(e.exerciseId)?.name ?? e.exerciseId,
          ),
          bro: resolveBro(p?.bro),
        }),
      })
      if (res.ok && readinessSeq.current === seq) {
        const data = (await res.json()) as { advice?: string }
        if (data.advice && readinessSeq.current === seq) {
          state.setReadiness(level, data.advice)
        }
      }
    } catch {
      /* Keep instant local fallback */
    } finally {
      if (readinessSeq.current === seq) setCheckingReadiness(false)
    }
  }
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
        <Tap
          label="My profile"
          onPress={() => router.push('/profile')}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: c.primary,
            backgroundColor: c.lilac,
          }}
        >
          <Image
            source={AVATARS[AVATAR_IDS.find((i) => i === p.avatar) ?? 'avatar_1']}
            style={{ width: 40, height: 40, borderRadius: 20 }}
          />
        </Tap>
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
        <View style={[s.card, { gap: 8, paddingVertical: 12 }]}>
          <View style={s.between}>
            <Text style={s.small}>How are you feeling?</Text>
            <Text style={[s.small, { color: c.lilac }]}>
              {checkingReadiness ? 'Adjusting…' : '1-tap readiness'}
            </Text>
          </View>
          <View style={[s.row, { gap: 8 }]}>
            {(
              [
                ['fresh', '⚡ Fresh'],
                ['normal', '👌 Normal'],
                ['beat', '😮‍💨 Beat'],
              ] as const
            ).map(([key, label]) => {
              const selected = state.readiness === key
              return (
                <Tap
                  key={key}
                  onPress={() => void pickReadiness(key)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 9,
                    borderRadius: 12,
                    backgroundColor: selected ? c.primary : c.surface2,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Bold',
                      fontSize: 12,
                      color: selected ? c.background : c.text,
                    }}
                  >
                    {label}
                  </Text>
                </Tap>
              )
            })}
          </View>
          {!!state.readinessNote && (
            <Text style={[s.body, { color: c.text, fontSize: 12 }]}>
              {state.readinessNote}
            </Text>
          )}
        </View>
      )}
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
      <Tap onPress={() => router.push('/edit-profile')}>
        <GymBroAvatar
          bro={resolveBro(p.bro)}
          emotion={
            state.readiness === 'fresh'
              ? 'hyped'
              : state.readiness === 'beat'
                ? 'focused'
                : 'proud'
          }
          line={
            state.readinessNote ||
            `Tap the center mic anytime to talk with ${resolveBro(p.bro).broName}, or tap here to customize.`
          }
        />
      </Tap>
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
            : rotationInfo.shifted
              ? rotationInfo.message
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
            {(state.readiness === 'beat' && !active
              ? Math.max(1, item.sets - 1)
              : item.sets)}{' '}
            × {item.reps}
          </Text>
        </View>
      ))}
    </Page>
  )
}
