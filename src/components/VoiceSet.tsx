import { useEffect, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import Constants from 'expo-constants'
import {
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio'
import { Action, s } from '@/components/Kit'
import { auth } from '@/services/firebase/client'
import { parseSet } from '@/services/voice/parseSet'

export function VoiceSet({
  onLog,
  onRecord,
}: {
  onLog: (weight: string, reps: string) => void
  onRecord: () => void
}) {
  const endpoint = Constants.expoConfig?.extra?.voiceEndpoint as
    | string
    | undefined
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const [phase, setPhase] = useState<
    'idle' | 'preparing' | 'recording' | 'sending'
  >('idle')
  const [transcript, setTranscript] = useState('')
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState<ReturnType<typeof parseSet>>(null)
  const alive = useRef(true)
  const recording = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const request = useRef<AbortController | undefined>(undefined)
  const fresh = useRef(0)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      fresh.current++
      clearTimeout(timer.current)
      request.current?.abort()
      if (recording.current) {
        recording.current = false
        void recorder
          .stop()
          .catch(() => {})
          .finally(() =>
            setAudioModeAsync({ allowsRecording: false }).catch(() => {}),
          )
      }
    }
  }, [recorder])

  async function stop() {
    if (!recording.current) return
    recording.current = false
    clearTimeout(timer.current)
    setPhase('sending')
    const attempt = fresh.current
    const active = () => alive.current && fresh.current === attempt
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      try {
        await recorder.stop()
      } finally {
        await setAudioModeAsync({ allowsRecording: false })
      }
      const uri = recorder.uri
      const token = await auth.currentUser?.getIdToken()
      if (!active()) return
      if (!uri || !token || !endpoint)
        throw Error('Couldn’t send this recording.')
      const form = new FormData()
      form.append('file', {
        uri,
        name: 'set.m4a',
        type: 'audio/mp4',
      } as unknown as Blob)
      const controller = new AbortController()
      request.current = controller
      timeout = setTimeout(() => controller.abort(), 30000)
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        body: form,
        signal: controller.signal,
      })
      const data = await response.json()
      if (!active()) return
      if (!response.ok) throw Error(data.error || 'Speech is unavailable.')
      const heard = typeof data.transcript === 'string' ? data.transcript : ''
      const parsed = parseSet(heard)
      setTranscript(heard)
      setDraft(parsed)
      if (!parsed)
        setMessage(
          'Say one weight in kg and one rep count, or enter the set below.',
        )
    } catch (error) {
      if (active())
        setMessage(
          error instanceof Error
            ? error.message
            : 'Couldn’t read the recording.',
        )
    } finally {
      clearTimeout(timeout)
      if (active()) setPhase('idle')
    }
  }

  async function start() {
    setPhase('preparing')
    setDraft(null)
    setTranscript('')
    setMessage('')
    const attempt = ++fresh.current
    const active = () => alive.current && fresh.current === attempt
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) {
        if (active())
          setMessage('Allow microphone access in Settings, or log manually.')
        return
      }
      if (!active()) return
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      })
      try {
        if (!active()) {
          await setAudioModeAsync({ allowsRecording: false })
          return
        }
        await recorder.prepareToRecordAsync()
        if (!active()) {
          await recorder.stop().catch(() => {})
          await setAudioModeAsync({ allowsRecording: false })
          return
        }
        onRecord()
        recorder.record()
        recording.current = true
        setPhase('recording')
        timer.current = setTimeout(() => void stop(), 10000)
      } catch (error) {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {})
        throw error
      }
    } catch {
      if (active()) setMessage('Couldn’t start the microphone.')
    } finally {
      if (active() && !recording.current) setPhase('idle')
    }
  }

  if (!endpoint || !auth.currentUser) return null
  return (
    <View style={{ gap: 8 }}>
      <Action
        secondary
        icon="mic-outline"
        title={
          phase === 'recording'
            ? 'Stop and transcribe'
            : phase === 'sending'
              ? 'Listening back…'
              : phase === 'preparing'
                ? 'Starting microphone…'
                : 'Say your set'
        }
        disabled={phase === 'sending' || phase === 'preparing'}
        onPress={phase === 'recording' ? stop : start}
      />
      <Text style={s.body}>
        {phase === 'recording'
          ? 'Recording · up to 10 seconds'
          : 'Try “Bees kilo, dus reps.” Audio is sent to Sarvam for transcription.'}
      </Text>
      {!!transcript && <Text style={s.body}>Heard “{transcript}”</Text>}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {message}
        </Text>
      )}
      {!!draft && (
        <Action
          title={`Log ${draft.weight} kg × ${draft.reps}`}
          icon="checkmark"
          onPress={() => onLog(draft.weight, draft.reps)}
        />
      )}
    </View>
  )
}
