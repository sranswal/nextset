import { Text, View } from 'react-native'
import { Page, Head, Bar, c, s } from '@/components/Kit'
import { useWorkoutStore } from '@/stores/workoutStore'
import { trainingDays } from '@/constants/training'
import { EXERCISES } from '@/constants/exercises'
export default function Analytics() {
  const { history, prefs, exerciseHistory } = useWorkoutStore()
  if (!prefs) return null
  const days = trainingDays(history)
  return (
    <Page tab>
      <Text style={[s.small, { color: c.primary }]}>Your training</Text>
      <Head>Progress</Head>
      <View style={s.card}>
        <Text style={s.sub}>Weekly goal</Text>
        <Head style={{ color: c.primary }}>
          {days} / {prefs.days} days
        </Head>
        <Bar value={days / prefs.days} />
        <Text style={s.body}>
          {days >= prefs.days
            ? 'Goal reached.'
            : 'Train on ' +
              (prefs.days - days) +
              ' more ' +
              (prefs.days - days === 1 ? 'day' : 'days') +
              ' this week to reach your goal.'}
        </Text>
      </View>
      <View style={s.row}>
        {[
          ['Sessions', history.length],
          ['Minutes', history.reduce((t, x) => t + x.durationMinutes, 0)],
        ].map(([title, value]) => (
          <View key={title} style={[s.card, { flex: 1 }]}>
            <Text style={s.small}>{title}</Text>
            <Head>{value}</Head>
          </View>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.sub}>Training days</Text>
        {[-3, -2, -1, 0].map((i) => (
          <View key={i} style={s.row}>
            <Text style={[s.body, { width: 91 }]}>
              {i === 0
                ? 'This week'
                : i === -1
                  ? 'Last week'
                  : -i + ' weeks ago'}
            </Text>
            <View style={{ flex: 1 }}>
              <Bar
                color={i === 0 ? c.primary : c.lilac}
                value={trainingDays(history, i) / 7}
              />
            </View>
            <Text style={s.sub}>{trainingDays(history, i)}</Text>
          </View>
        ))}
      </View>
      <Text style={s.sub}>Last recorded sets</Text>
      {!history.length && (
        <Text style={s.body}>Finish a workout to see your numbers here.</Text>
      )}
      {Object.entries(exerciseHistory).map(([id, e]) => (
        <View key={id} style={s.between}>
          <Text style={[s.body, { flex: 1, color: c.text }]}>
            {EXERCISES[id]?.name ?? id}
          </Text>
          <Text style={[s.body, { color: c.lilac }]}>
            {e.lastWeight ? e.lastWeight + ' kg × ' : ''}
            {e.lastReps} {id === 'plank' ? 'sec' : 'reps'}
          </Text>
        </View>
      ))}
    </Page>
  )
}
