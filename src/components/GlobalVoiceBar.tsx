import { useState } from 'react'
import { Text, View } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Tap, Icon, c, s } from '@/components/Kit'
import { VoiceSet } from '@/components/VoiceSet'
import { useCoach } from '@/components/coach'
import { resolveBro } from '@/constants/gymbro'
import { trainingDays } from '@/constants/training'
import { useAuthStore } from '@/stores/authStore'
import { getActiveWorkout, useWorkoutStore } from '@/stores/workoutStore'
import { newSessionId } from '@/services/workouts/workoutService'

export function GlobalVoiceBar() {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const user = useAuthStore((st) => st.user)
  const st = useWorkoutStore()
  const { silence, playAudio } = useCoach()

  if (!user || !st.prefs) return null
  const p = st.prefs
  const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
    | string
    | undefined
  if (!voiceEndpoint || !user.id || user.guest) return null

  const bro = resolveBro(p.bro)

  async function handleVoiceCommand(transcript: string) {
    if (!voiceEndpoint || !user) return
    const endpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/assistant')
    setBusy(true)
    try {
      const topPRs = Object.entries(st.exerciseHistory)
        .filter(([, v]) => v.pr1)
        .slice(0, 4)
        .map(([k, v]) => `${k}: ${v.pr1}kg`)
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'global',
          transcript,
          languageCode: p.language || 'hi-IN',
          bro,
          speak: p.voice,
          stats: {
            weeklyDays: trainingDays(st.history),
            goalDays: p.days,
            totalSessions: st.history.length,
            activeWorkoutName: getActiveWorkout(st).name,
            lastNote: [...st.history].reverse().find((h) => h.note)?.note,
            topPRs,
          },
        }),
      })
      if (!res.ok) return
      const data = (await res.json()) as {
        action?: string
        reply?: string
        audioBase64?: string | null
      }
      if (data.reply) setReply(data.reply)
      if (p.voice && data.audioBase64) playAudio(data.audioBase64)

      if (data.action === 'start_workout' || data.action === 'quick_workout') {
        if (!useWorkoutStore.getState().isWorkoutActive) {
          useWorkoutStore.setState({ quick: data.action === 'quick_workout' })
          st.startWorkout(newSessionId(user.id))
        }
        setOpen(false)
        router.push('/workout')
      } else if (data.action === 'nav_progress') {
        router.push('/analytics')
      } else if (data.action === 'nav_history') {
        router.push('/history')
      } else if (data.action === 'nav_profile') {
        router.push('/profile')
      } else if (data.action === 'nav_home') {
        router.push('/home')
      } else if (data.action === 'set_readiness_beat') {
        st.setReadiness('beat', data.reply || 'Adjusted for low readiness.')
      } else if (data.action === 'set_readiness_fresh') {
        st.setReadiness('fresh', data.reply || 'Ready to push!')
      }
    } catch {
      setReply('Could not reach voice assistant.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderTopWidth: 1,
        borderTopColor: c.border,
        paddingHorizontal: 16,
        paddingVertical: 8,
        gap: 8,
      }}
    >
      {open ? (
        <View style={{ gap: 8 }}>
          <View style={s.between}>
            <Text style={[s.small, { color: c.primary }]}>
              🎙️ {bro.broName} · Voice Assistant
            </Text>
            <Tap onPress={() => setOpen(false)}>
              <Text style={s.link}>Close</Text>
            </Tap>
          </View>
          {!!reply && (
            <Text style={[s.body, { color: c.text, fontSize: 13 }]}>
              {busy ? 'Thinking…' : reply}
            </Text>
          )}
          <VoiceSet
            purpose="ask"
            languageCode={p.language}
            onRecord={silence}
            onLog={() => {}}
            onNote={(text) => void handleVoiceCommand(text)}
          />
        </View>
      ) : (
        <Tap
          onPress={() => setOpen(true)}
          style={{
            ...s.between,
            backgroundColor: c.surface2,
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <View style={[s.row, { gap: 8 }]}>
            <Icon name="mic-outline" color={c.primary} size={18} />
            <Text style={[s.body, { color: c.text, fontSize: 13 }]}>
              Ask {bro.broName}: “Start workout”, “Show PRs”, “Feeling beat”…
            </Text>
          </View>
          <Text style={[s.small, { color: c.primary }]}>Speak</Text>
        </Tap>
      )}
    </View>
  )
}
