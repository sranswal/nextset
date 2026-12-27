import { Text, View } from 'react-native'
import { Page, Head, Icon, c, s } from '@/components/Kit'
import { useWorkoutStore } from '@/stores/workoutStore'
export default function History() {
  const history = useWorkoutStore((s) => s.history)
  return (
    <Page tab>
      <Text style={[s.small, { color: c.primary }]}>
        {history.length} sessions
      </Text>
      <Head>History</Head>
      {!history.length && (
        <View style={s.card}>
          <Icon name="calendar-outline" color={c.lilac} size={32} />
          <Text style={s.sub}>Your training log starts here.</Text>
          <Text style={s.body}>
            Completed sessions will appear here, even when you train offline.
          </Text>
        </View>
      )}
      {history
        .slice()
        .reverse()
        .map((h) => {
          const d = new Date(h.completedAt)
          return (
            <View key={h.id} style={[s.card, s.row]}>
              <View style={{ minWidth: 56, alignItems: 'center' }}>
                <Text style={s.small}>
                  {d.toLocaleString('en-US', { month: 'short' })}
                </Text>
                <Head
                  style={{ fontSize: 36, lineHeight: 40, color: c.primary }}
                >
                  {d.getDate()}
                </Head>
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={s.sub}>{h.workoutName}</Text>
                <Text style={s.body}>
                  {h.durationMinutes} min ·{' '}
                  {d.toLocaleDateString('en-US', {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                {!!h.note && (
                  <Text style={[s.body, { color: c.lilac }]}>“{h.note}”</Text>
                )}
              </View>
              <Icon name="checkmark-circle" color={c.primary} />
            </View>
          )
        })}
    </Page>
  )
}
