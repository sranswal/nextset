import { useState } from 'react'
import { Text, View } from 'react-native'
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg'
import { Page, Head, Bar, Tap, c, s } from '@/components/Kit'
import { useWorkoutStore, resolveExercise } from '@/stores/workoutStore'
import { smartRotationStatus, trainingDays } from '@/constants/training'
import { getExerciseTrend } from '@/constants/workoutMath'

const DEFAULT_LIFTS = ['leg_press', 'machine_chest_press', 'seated_cable_row']

export default function Analytics() {
  const { history, prefs, exerciseHistory } = useWorkoutStore()
  const loggedIds = Object.keys(exerciseHistory).filter(
    (id) => Number(exerciseHistory[id]?.lastWeight) > 0,
  )
  const liftChoices = Array.from(
    new Set([...loggedIds, ...DEFAULT_LIFTS]),
  ).slice(0, 5)
  const [selectedLift, setSelectedLift] = useState(liftChoices[0] || 'leg_press')

  if (!prefs) return null
  const days = trainingDays(history)
  const rotationInfo = smartRotationStatus(history, prefs)
  const trend = getExerciseTrend(
    history,
    selectedLift,
    exerciseHistory[selectedLift],
  )

  const chartW = 280
  const chartH = 110
  const padX = 20
  const padY = 16
  const values = trend.map((pt) => pt.est1RM || pt.weight)
  const minVal = values.length ? Math.min(...values) * 0.9 : 0
  const maxVal = values.length ? Math.max(...values) * 1.05 : 100
  const span = Math.max(1, maxVal - minVal)
  const coords = trend.map((pt, i) => {
    const x =
      trend.length === 1
        ? chartW / 2
        : padX + (i / (trend.length - 1)) * (chartW - padX * 2)
    const val = pt.est1RM || pt.weight
    const y = chartH - padY - ((val - minVal) / span) * (chartH - padY * 2)
    return { x, y, val, label: pt.label }
  })
  const polylinePoints = coords.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <Page tab>
      <Text style={[s.small, { color: c.primary }]}>Your training</Text>
      <Head>Progress</Head>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.sub}>Weekly goal</Text>
          {rotationInfo.flexibleStreakWeeks > 0 && (
            <Text style={[s.small, { color: c.primary }]}>
              🔥 {rotationInfo.flexibleStreakWeeks}w streak
            </Text>
          )}
        </View>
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
        <Text style={[s.body, { color: c.lilac, fontSize: 12 }]}>
          {rotationInfo.message}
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
        <View style={s.between}>
          <Text style={s.sub}>4-week lift trend (Est. 1RM)</Text>
          {!!coords.length && (
            <Text style={[s.small, { color: c.primary }]}>
              Best {Math.round(Math.max(...values))} kg
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {liftChoices.map((id) => {
            const active = id === selectedLift
            return (
              <Tap
                key={id}
                onPress={() => setSelectedLift(id)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: active ? c.primary : c.surface2,
                }}
              >
                <Text
                  style={[
                    s.small,
                    { color: active ? c.background : c.text },
                  ]}
                >
                  {resolveExercise(id)?.name ?? id}
                </Text>
              </Tap>
            )
          })}
        </View>
        {coords.length ? (
          <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
            <Line
              x1={padX}
              y1={chartH - padY}
              x2={chartW - padX}
              y2={chartH - padY}
              stroke="#2C2C38"
              strokeWidth={1}
            />
            {coords.length > 1 && (
              <Polyline
                fill="none"
                stroke={c.primary}
                strokeWidth={2.5}
                points={polylinePoints}
              />
            )}
            {coords.map((pt, idx) => (
              <Circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={4}
                fill={c.primary}
              />
            ))}
            {coords.map((pt, idx) => (
              <SvgText
                key={`t-${idx}`}
                x={pt.x}
                y={chartH - 3}
                fontSize={9}
                fill={c.textMuted}
                textAnchor="middle"
              >
                {pt.label}
              </SvgText>
            ))}
          </Svg>
        ) : (
          <Text style={s.body}>
            Log weighted sets on this lift to chart your 4-week 1RM trend.
          </Text>
        )}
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
      <Text style={s.sub}>Personal records & last sets</Text>
      {!history.length && (
        <Text style={s.body}>Finish a workout to see your numbers here.</Text>
      )}
      {Object.entries(exerciseHistory).map(([id, e]) => (
        <View key={id} style={s.between}>
          <View style={{ flex: 1 }}>
            <Text style={[s.body, { color: c.text }]}>
              {resolveExercise(id)?.name ?? id}
            </Text>
            {!!e.pr1 && (
              <Text style={[s.small, { color: c.primary }]}>
                🏆 Est. 1RM PR: {e.pr1} kg
              </Text>
            )}
          </View>
          <Text style={[s.body, { color: c.lilac }]}>
            {e.lastWeight ? e.lastWeight + ' kg × ' : ''}
            {e.lastReps} {id === 'plank' ? 'sec' : 'reps'}
          </Text>
        </View>
      ))}
    </Page>
  )
}
