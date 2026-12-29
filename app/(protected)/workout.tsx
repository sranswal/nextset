import { useEffect, useRef, useState } from 'react'
import { showAlert } from '@/components/AppDialog'
import { VoiceSet } from '@/components/VoiceSet'
import { View, Text, Keyboard, AppState } from 'react-native'
import { router, Redirect, useIsFocused } from 'expo-router'
import {
  useWorkoutStore as store,
  getActiveWorkout,
  resolveExercise,
} from '@/stores/workoutStore'
import { EXERCISES } from '@/constants/exercises'
import {
  Page,
  Head,
  Icon,
  Round,
  Action,
  Field,
  Tap,
  Bar,
  s,
  c,
} from '@/components/Kit'
import { useCoach, type CoachAction, type Cue } from '@/components/coach'
import { GymBroAvatar } from '@/components/GymBroAvatar'
import { resolveBro } from '@/constants/gymbro'
import { buildWarmupRamp, calculatePlates } from '@/constants/workoutMath'

export default function Workout() {
  const st = store()
  if (st.isWorkoutComplete) return <Redirect href="/summary" />
  if (!st.isWorkoutActive || !st.prefs) return <Redirect href="/home" />
  return <Session />
}
function Session() {
  const st = store(),
    p = st.prefs!
  const {
    currentExerciseIndex: index,
    currentSetNumber: num,
    isResting: rest,
    restTimeRemaining: seconds,
  } = st
  const workout = getActiveWorkout(st)
  const items = workout.steps.filter((e) => e.type === 'exercise')
  const item = items[index]
  const planned = item.exerciseId
  const id = st.actualExerciseMap[planned] || planned
  const exercise = resolveExercise(id) ?? EXERCISES.leg_press
  const timed = id === 'plank'
  const previous = st.exerciseHistory[id]
  const lastNote = [...st.history].reverse().find((h) => h.note)?.note
  const lastSessionAt = st.history.at(-1)?.completedAt
  const daysSinceLast = lastSessionAt
    ? Math.floor((Date.now() - Date.parse(lastSessionAt)) / 86400000)
    : undefined
  const bro = resolveBro(p.bro)
  const prior = st.loggedSets[id]?.at(-1)
  const [weight, setWeight] = useState(''),
    [reps, setReps] = useState(''),
    [question, setQuestion] = useState('')
  const [swapping, swap] = useState(false)
  const [showPlates, setShowPlates] = useState(false)
  const [listenSignal, setListenSignal] = useState(0)
  const { speak, askCoach, asking, silence, line, emotion } = useCoach()
  const refWeight =
    Number(weight) ||
    Number(prior?.weight) ||
    Number(previous?.lastWeight) ||
    0
  const plateInfo = calculatePlates(refWeight, st.barWeightKg)
  const warmupSets = buildWarmupRamp(refWeight)

  function handleCoachAction(action: CoachAction) {
    if (action.type === 'skip_rest') {
      st.stopRestTimer()
    } else if (action.type === 'add_rest') {
      st.addRestTime(action.value)
    } else if (action.type === 'add_set') {
      st.adjustCurrentSets(action.value)
    } else if (action.type === 'adjust_weight') {
      const base = refWeight || 20
      setWeight(String(Math.max(0, base + action.value)))
    }
  }
  const focused = useIsFocused()
  const initial = useRef(true)
  const done = Object.values(st.loggedSets).flat().length
  const pos = items.slice(0, index).reduce((sum, x) => sum + x.sets, 0) + num
  const total = items.reduce((sum, x) => sum + x.sets, 0)
  const plannedEx = resolveExercise(planned)
  const options = [planned, ...(plannedEx?.variations ?? [])].filter(
    (x) => {
      const ex = resolveExercise(x)
      return (
        x !== id &&
        ex &&
        (p.gym || ex.equipment === 'bodyweight')
      )
    },
  )
  const next = items[index + 1]
  const [foreground, setForeground] = useState(
    AppState.currentState === 'active',
  )
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      setForeground(s === 'active')
      if (s !== 'active') silence()
    })
    return () => sub.remove()
  }, [silence])
  useEffect(() => {
    if (!focused || !foreground) return
    if (initial.current) {
      initial.current = false
      const last = st.history.at(-1)
      if (!done && pos === 1)
        speak(
          last && Date.now() - Date.parse(last.completedAt) > 5 * 86400000
            ? 'back'
            : 'start',
          p.voice,
        )
    }
    if (!rest) return
    function tick() {
      if (!store.getState().isResting) return
      st.tickRestTimer()
      if (!store.getState().isResting) {
        speak(num === item.sets ? 'last' : 'ready', p.voice)
        if (st.handsFree) {
          void askCoach({
            exercise: exercise.name,
            previousWeight: prior?.weight ?? previous?.lastWeight,
            previousReps: prior?.reps ?? previous?.lastReps,
            mode: 'preview',
            languageCode: p.language,
            userGender: p.userGender,
            bro,
            audible: p.voice,
            onSpeechDone: () => setListenSignal((n) => n + 1),
          })
        }
      }
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [focused, foreground, rest, p.voice, num, item.sets, speak])
  useEffect(() => {
    if (!focused || rest || num !== 1 || (!previous && !lastNote && st.readiness === 'normal')) return
    void askCoach({
      exercise: exercise.name,
      previousWeight: previous?.lastWeight,
      previousReps: previous?.lastReps,
      lastNote: st.readinessNote || lastNote,
      mode: 'preview',
      languageCode: p.language,
      userGender: p.userGender,
      bro,
      daysSinceLast,
      audible: false,
    })
  }, [id, num])
  function clear() {
    Keyboard.dismiss()
    setWeight('')
    setReps('')
    swap(false)
  }
  function advance(
    skip?: 'set' | 'exercise',
    spoken?: { weight: string; reps: string },
  ) {
    if (store.getState() !== st || rest) return
    const w = (spoken?.weight ?? weight).trim().replace(',', '.'),
      r = (spoken?.reps ?? reps).trim()
    if (
      !skip &&
      (!/^\d{1,4}$/.test(r) ||
        Number(r) < 1 ||
        (w && !/^\d{1,4}(\.\d{1,2})?$/.test(w)))
    )
      return showAlert(
        'Check this set',
        'Enter a positive whole number for ' +
          (timed ? 'seconds' : 'reps') +
          ' and an optional weight in kg.',
      )
    clear()
    if (skip === 'exercise') st.skipExercise()
    else if (skip === 'set') st.skipSet()
    else st.logSet(w, r, !!spoken)
    const after = store.getState()
    if (after.isWorkoutComplete) return
    let cue: Cue | undefined
    if (
      !skip &&
      previous &&
      Number(previous.lastWeight) === Number(w) &&
      !!w &&
      !timed &&
      Number(r) > Number(previous.lastReps) &&
      num === 1
    )
      cue = 'progress'
    else if (!skip && done + 1 === Math.ceil(total / 2) && total > 3)
      cue = 'half'
    else if (after.isResting && !skip) cue = 'rest'
    else if (after.currentExerciseIndex !== index && !skip) cue = 'next'
    if (cue) speak(cue, p.voice)
    else {
      silence()
      speak('skipped', false)
    }
    void askCoach({
      exercise: exercise.name,
      weight: skip ? undefined : w,
      reps: skip ? undefined : r,
      previousWeight: previous?.lastWeight,
      previousReps: previous?.lastReps,
      lastNote,
      mode: skip ? 'roast' : 'post-set',
      languageCode: p.language,
      userGender: p.userGender,
      bro,
      daysSinceLast,
      audible: p.voice,
      onAction: handleCoachAction,
      onSpeechDone: st.handsFree
        ? () => setListenSignal((n) => n + 1)
        : undefined,
    })
  }
  function toggle() {
    const voice = !p.voice
    store.setState({ prefs: { ...p, voice } })
    if (!voice) silence()
    else speak(rest ? 'rest' : 'ready', true)
  }
  function finish() {
    showAlert(
      done ? 'Finish early?' : 'Discard workout?',
      done
        ? 'Only your logged sets will count.'
        : 'You haven’t logged a set yet.',
      [
        { text: 'Keep training', style: 'cancel' },
        {
          text: done ? 'Save session' : 'Discard',
          onPress: () => {
            if (done) st.completeWorkout()
            else {
              st.resetWorkout()
              router.replace('/home')
            }
          },
        },
      ],
    )
  }
  return (
    <Page>
      <View style={s.between}>
        <Round
          name="chevron-down"
          label="Minimize workout"
          onPress={() => router.replace('/home')}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={s.small}>{workout.name}</Text>
          <Text style={s.body}>
            Exercise {index + 1} of {items.length}
            {st.readiness !== 'normal'
              ? ` · ${st.readiness === 'beat' ? '😮‍💨 Lighter' : '⚡ Fresh'}`
              : ''}
          </Text>
        </View>
        <Round
          name={p.voice ? 'volume-high' : 'volume-mute-outline'}
          label={p.voice ? 'Mute coach' : 'Enable coach'}
          active={p.voice}
          onPress={toggle}
        />
      </View>
      <Bar value={(pos - 1) / total} />
      <View style={{ gap: 6 }}>
        <View style={s.between}>
          <Text style={[s.small, { color: c.primary }]}>
            {rest ? 'Rest before set' : exercise.equipment + '   /   Set'} {num}{' '}
            of {item.sets}
          </Text>
          {!!options.length && !rest && (
            <Tap onPress={() => swap(!swapping)}>
              <Text style={s.link}>{swapping ? 'Close' : 'Swap exercise'}</Text>
            </Tap>
          )}
        </View>
        <Head style={{ fontSize: 43, lineHeight: 45 }}>{exercise.name}</Head>
        <Text style={s.body}>
          Target{' '}
          {timed
            ? '45–60 sec'
            : item.reps.includes('sec')
              ? '8–12 reps'
              : item.reps.includes('/')
                ? item.reps
                : item.reps + ' reps'}
          {previous
            ? '    ·    Last time   ' +
              (previous.lastWeight ? previous.lastWeight + ' kg × ' : '') +
              previous.lastReps +
              (timed ? ' sec' : '')
            : ''}
        </Text>
      </View>
      {swapping && (
        <View style={s.card}>
          {options.map((x) => (
            <Tap
              key={x}
              onPress={() => {
                clear()
                st.replaceExercise(planned, x)
              }}
            >
              <Text style={s.link}>{resolveExercise(x)?.name ?? x}</Text>
            </Tap>
          ))}
        </View>
      )}
      {rest ? (
        <View
          style={[
            s.card,
            { alignItems: 'center', backgroundColor: c.lilac, gap: 8 },
          ]}
        >
          <Text style={[s.small, { color: c.background }]}>Recovery</Text>
          <Head style={{ fontSize: 92, lineHeight: 100, color: c.background }}>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </Head>
          <Tap onPress={() => st.addRestTime(15)}>
            <Text style={[s.link, { color: c.background }]}>+ 15 seconds</Text>
          </Tap>
          <View style={{ alignSelf: 'stretch' }}>
            <Action
              secondary
              title="End rest"
              icon="play"
              onPress={() => {
                st.stopRestTimer()
                speak(num === item.sets ? 'last' : 'ready', p.voice)
              }}
            />
          </View>
        </View>
      ) : (
        <>
          <View style={s.card}>
            {!timed && focused && (
              <VoiceSet
                key={st.activeSessionId + ':' + index + ':' + num + ':' + id}
                languageCode={p.language}
                exercise={exercise.name}
                onRecord={silence}
                onLog={(weight, reps) => advance(undefined, { weight, reps })}
                autoListenSignal={st.handsFree && !rest ? listenSignal : 0}
                autoConfirm={st.handsFree}
              />
            )}
            <View style={s.row}>
              {(timed ? [1] : [0, 1]).map((i) => (
                <View key={i} style={{ flex: 1, gap: 10 }}>
                  <Text style={s.small}>
                    {i ? (timed ? 'Seconds' : 'Reps') : 'Weight · kg'}
                  </Text>
                  <Field
                    accessibilityLabel={
                      i ? (timed ? 'Seconds' : 'Reps') : 'Weight in kg'
                    }
                    keyboardType={i ? 'number-pad' : 'decimal-pad'}
                    maxLength={i ? 4 : 7}
                    placeholder={i ? '—' : '0'}
                    style={{
                      fontFamily: 'Display',
                      fontSize: 38,
                      textAlign: 'center',
                      height: 74,
                      paddingVertical: 0,
                    }}
                    value={i ? reps : weight}
                    onChangeText={i ? setReps : setWeight}
                  />
                </View>
              ))}
            </View>
            {(prior || previous) && (
              <Tap
                onPress={() => {
                  setReps(prior?.reps ?? previous?.lastReps ?? '')
                  setWeight(prior?.weight ?? previous?.lastWeight ?? '')
                }}
              >
                <Text
                  style={[s.link, { textAlign: 'center', paddingVertical: 4 }]}
                >
                  {prior ? 'Repeat last set' : 'Use last session’s numbers'}
                </Text>
              </Tap>
            )}
            <Action
              title={pos === total ? 'Log set & finish' : 'Log set'}
              icon="checkmark"
              onPress={() => advance()}
            />
            {!timed && exercise.equipment !== 'bodyweight' && (
              <View style={{ gap: 8 }}>
                <Tap
                  onPress={() => setShowPlates((v) => !v)}
                  style={{
                    ...s.between,
                    backgroundColor: c.surface2,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                >
                  <Text style={[s.body, { color: c.text, flex: 1, fontSize: 12 }]}>
                    🧮 {refWeight > 0 ? plateInfo.text : `Plate math · ${st.barWeightKg} kg bar`}
                  </Text>
                  <Text style={[s.small, { color: c.primary }]}>
                    {showPlates ? 'Hide' : 'Plates & warm-up'}
                  </Text>
                </Tap>
                {showPlates && (
                  <View
                    style={{
                      backgroundColor: c.surface2,
                      borderRadius: 14,
                      padding: 12,
                      gap: 10,
                    }}
                  >
                    <View style={s.between}>
                      <Text style={s.small}>Bar weight</Text>
                      <View style={[s.row, { gap: 6 }]}>
                        {([20, 15] as const).map((bar) => (
                          <Tap
                            key={bar}
                            onPress={() => st.setBarWeightKg(bar)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              borderRadius: 999,
                              backgroundColor:
                                st.barWeightKg === bar ? c.primary : c.surface,
                            }}
                          >
                            <Text
                              style={[
                                s.small,
                                {
                                  color:
                                    st.barWeightKg === bar
                                      ? c.background
                                      : c.text,
                                },
                              ]}
                            >
                              {bar} kg
                            </Text>
                          </Tap>
                        ))}
                      </View>
                    </View>
                    <Text style={[s.body, { color: c.text }]}>
                      {plateInfo.text}
                    </Text>
                    {!!warmupSets.length && (
                      <View style={{ gap: 6 }}>
                        <Text style={s.small}>2-set warm-up ramp</Text>
                        {warmupSets.map((wSet) => (
                          <View key={wSet.label} style={s.between}>
                            <Text style={s.body}>
                              {wSet.label}: {wSet.weightKg} kg × {wSet.reps}
                            </Text>
                            <Tap
                              onPress={() => {
                                setWeight(String(wSet.weightKg))
                                setReps(String(wSet.reps))
                              }}
                            >
                              <Text style={s.link}>Use</Text>
                            </Tap>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
          <View style={s.between}>
            <Tap onPress={() => advance('set')}>
              <Text style={s.link}>Skip set</Text>
            </Tap>
            <Tap onPress={() => advance('exercise')}>
              <Text style={s.link}>Skip exercise</Text>
            </Tap>
          </View>
        </>
      )}
      <GymBroAvatar
        bro={bro}
        emotion={emotion}
        line={line}
        asking={asking}
        isResting={rest}
        prBadge={st.lastSetPR?.exerciseId === id ? st.lastSetPR.label : null}
      />
      <Tap
        onPress={() => st.setHandsFree(!st.handsFree)}
        style={{
          ...s.between,
          backgroundColor: st.handsFree ? c.primary + '22' : c.surface,
          borderWidth: 1,
          borderColor: st.handsFree ? c.primary : c.surface2,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 10,
        }}
      >
        <Text style={[s.body, { color: c.text }]}>
          🎧 Hands-free conversational loop
        </Text>
        <Text style={[s.small, { color: st.handsFree ? c.primary : c.textMuted }]}>
          {st.handsFree ? 'ON' : 'OFF'}
        </Text>
      </Tap>
      {rest && (
        <View style={{ gap: 8 }}>
          <VoiceSet
            purpose="ask"
            languageCode={p.language}
            exercise={exercise.name}
            onRecord={silence}
            onLog={() => {}}
            autoListenSignal={st.handsFree && rest ? listenSignal : 0}
            onNote={(q) => {
              void askCoach({
                exercise: exercise.name,
                weight: prior?.weight ?? previous?.lastWeight,
                reps: prior?.reps ?? previous?.lastReps,
                previousWeight: previous?.lastWeight,
                previousReps: previous?.lastReps,
                lastNote,
                mode: 'ask',
                languageCode: p.language,
                userGender: p.userGender,
                bro,
                daysSinceLast,
                question: q,
                audible: p.voice,
                onAction: handleCoachAction,
                onSpeechDone: st.handsFree
                  ? () => setListenSignal((n) => n + 1)
                  : undefined,
              })
            }}
          />
          <View style={s.row}>
            <Field
              style={{ flex: 1, height: 46, paddingVertical: 0 }}
              placeholder="Or type a question…"
              value={question}
              onChangeText={setQuestion}
              returnKeyType="send"
              onSubmitEditing={() => {
                const q = question.trim()
                if (!q || asking) return
                setQuestion('')
                void askCoach({
                  exercise: exercise.name,
                  weight: prior?.weight ?? previous?.lastWeight,
                  reps: prior?.reps ?? previous?.lastReps,
                  previousWeight: previous?.lastWeight,
                  previousReps: previous?.lastReps,
                  languageCode: p.language,
                  question: q,
                  audible: p.voice,
                })
              }}
            />
            <Tap
              onPress={() => {
                const q = question.trim()
                if (!q || asking) return
                setQuestion('')
                void askCoach({
                  exercise: exercise.name,
                  weight: prior?.weight ?? previous?.lastWeight,
                  reps: prior?.reps ?? previous?.lastReps,
                  previousWeight: previous?.lastWeight,
                  previousReps: previous?.lastReps,
                  languageCode: p.language,
                  question: q,
                  audible: p.voice,
                })
              }}
              style={{
                backgroundColor: c.lilac,
                paddingHorizontal: 16,
                height: 46,
                borderRadius: 999,
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: c.background, fontFamily: 'Bold' }}>
                Ask
              </Text>
            </Tap>
          </View>
        </View>
      )}
      <Text style={s.body}>
        {done} {done === 1 ? 'set' : 'sets'} logged
        {next
          ? '    ·    Up next   ' + (resolveExercise(next.exerciseId)?.name ?? next.exerciseId)
          : '    ·    Final exercise'}
      </Text>
      <Tap onPress={finish}>
        <Text style={[s.link, { textAlign: 'center', color: c.textMuted }]}>
          End workout
        </Text>
      </Tap>
    </Page>
  )
}
