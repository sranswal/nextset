import { useEffect, useRef, useState } from 'react'
import { View, Text, Share } from 'react-native'
import { router, Redirect } from 'expo-router'
import { Page, Head, Action, Plates, c, s } from '@/components/Kit'
import { VoiceSet } from '@/components/VoiceSet'
import { useAuthStore } from '@/stores/authStore'
import { saveSessionNote } from '@/services/workouts/workoutService'
import {
  useWorkoutStore as store,
  getActiveWorkout,
} from '@/stores/workoutStore'
import { trainingDays } from '@/constants/training'
import { useCoach } from '@/components/coach'
export default function Summary() {
  const st = store(),
    p = st.prefs,
    summary = st.lastCompletedWorkout
  const days = trainingDays(st.history)
  const hit =
    days >= (p?.days ?? 3) && trainingDays(st.history.slice(0, -1)) < days
  const { speak, silence, line } = useCoach(),
    played = useRef(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    if (summary?.totalSets && !played.current) {
      played.current = true
      speak(hit ? 'goal' : 'done', !!p?.voice)
    }
  }, [speak])
  if (!summary || !p) return <Redirect href="/home" />
  function home() {
    st.resetWorkout()
    router.replace('/home')
  }
  return (
    <Page
      footer={
        <Action title="Back to today" icon="arrow-forward" onPress={home} />
      }
    >
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Plates size={240} />
        <Text style={[s.small, { color: c.primary }]}>
          {summary.workoutName}
        </Text>
        <Head style={{ textAlign: 'center' }}>
          {!summary.totalSets
            ? 'No sets logged'
            : hit
              ? 'Goal reached!'
              : 'Session saved.'}
        </Head>
        <Text style={[s.body, { textAlign: 'center' }]}>
          {line || 'Only completed sets count toward your week.'}
        </Text>
      </View>
      {!!summary.totalSets && (
        <View style={[s.card, s.between]}>
          {[
            ['Minutes', summary.durationMinutes],
            ['Exercises', summary.totalExercises],
            ['Sets', summary.totalSets],
          ].map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center' }}>
              <Head style={{ color: c.primary }}>{v}</Head>
              <Text style={s.small}>
                {v === 1 ? k.toString().slice(0, -1) : k}
              </Text>
            </View>
          ))}
        </View>
      )}
      {!!summary.prs?.length && (
        <View
          style={[
            s.card,
            {
              borderWidth: 1,
              borderColor: c.primary,
              gap: 6,
            },
          ]}
        >
          <Text style={[s.small, { color: c.primary }]}>
            🏆 New personal records today
          </Text>
          <Text style={[s.body, { color: c.text }]}>
            {summary.prs.join(' · ')}
          </Text>
        </View>
      )}
      <View style={s.card}>
        <Text style={s.sub}>
          {days} of {p.days} training days this week
        </Text>
        <Text style={s.body}>Next session · {getActiveWorkout(st).name}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.sub}>Workout note (Sarvam Dictate)</Text>
        {!!note && <Text style={[s.body, { color: c.text }]}>{note}</Text>}
        <VoiceSet
          purpose="note"
          languageCode={p.language}
          onRecord={silence}
          onLog={() => {}}
          onNote={(text) => {
            setNote(text)
            st.saveLastNote(text)
            const user = useAuthStore.getState().user
            const last = st.history.at(-1)
            if (user && !user.guest && last) {
              void saveSessionNote(user.id, last.id, text)
            }
          }}
        />
      </View>
      {!!summary.totalSets && (
        <Action
          secondary
          title="Share workout"
          icon="share-social-outline"
          onPress={() => {
            const msg =
              `${summary.workoutName} · ${summary.durationMinutes} min · ${summary.totalSets} sets (${summary.totalExercises} exercises)` +
              (note ? `\n“${note}”` : '') +
              '\nTracked with NextSet'
            void Share.share({ message: msg })
          }}
        />
      )}
    </Page>
  )
}
