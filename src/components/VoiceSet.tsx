import { useEffect, useRef, useState } from 'react'
import { Platform, Text, View } from 'react-native'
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

function postAudio(
  endpoint: string,
  token: string,
  form: FormData,
  signal: AbortSignal,
): Promise<{ ok: boolean; data: { transcript?: string; error?: string } }> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(Error('Request aborted.'))
      return
    }
    const xhr = new XMLHttpRequest()
    const onAbort = () => xhr.abort()
    signal.addEventListener('abort', onAbort, { once: true })
    xhr.open('POST', endpoint)
    xhr.setRequestHeader('Authorization', 'Bearer ' + token)
    xhr.onload = () => {
      signal.removeEventListener('abort', onAbort)
      try {
        const data = JSON.parse(xhr.responseText || '{}')
        resolve({ ok: xhr.status >= 200 && xhr.status < 300, data })
      } catch {
        reject(Error('Speech is unavailable.'))
      }
    }
    xhr.onerror = () => {
      signal.removeEventListener('abort', onAbort)
      reject(Error('Couldn’t reach speech service.'))
    }
    xhr.onabort = () => {
      signal.removeEventListener('abort', onAbort)
      reject(Error('Request timed out.'))
    }
    xhr.send(form)
  })
}

export function VoiceSet({
  onLog,
  onRecord,
  languageCode,
  exercise,
  purpose = 'set',
  hint,
  hideTranscript = false,
  onNote,
  onPhaseChange,
  autoListenSignal = 0,
  autoConfirm = false,
}: {
  onLog: (weight: string, reps: string) => void
  onRecord: () => void
  languageCode?: string
  exercise?: string
  purpose?: 'set' | 'note' | 'ask'
  hint?: string
  hideTranscript?: boolean
  onNote?: (text: string) => void
  onPhaseChange?: (phase: 'idle' | 'preparing' | 'recording' | 'sending') => void
  autoListenSignal?: number
  autoConfirm?: boolean
}) {
  const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
    | string
    | undefined
  const endpoint = voiceEndpoint
    ? voiceEndpoint.replace(/\/voice\/set$/, '/voice/dictate')
    : undefined
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  })
  const [phase, setPhase] = useState<
    'idle' | 'preparing' | 'recording' | 'sending'
  >('idle')
  useEffect(() => {
    onPhaseChange?.(phase)
  }, [phase, onPhaseChange])
  const [transcript, setTranscript] = useState('')
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState<ReturnType<typeof parseSet>>(null)
  const alive = useRef(true)
  const recording = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const vad = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const heardSpeech = useRef(false)
  const silentSince = useRef(0)
  const request = useRef<AbortController | undefined>(undefined)
  const fresh = useRef(0)
  const lastSignal = useRef(autoListenSignal)

  useEffect(() => {
    if (
      autoListenSignal > 0 &&
      autoListenSignal !== lastSignal.current &&
      phase === 'idle' &&
      !recording.current
    ) {
      lastSignal.current = autoListenSignal
      void start()
    }
  }, [autoListenSignal, phase])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      fresh.current++
      clearTimeout(timer.current)
      clearInterval(vad.current)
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
    clearInterval(vad.current)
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
      if (Platform.OS === 'web') {
        const blob = await (await fetch(uri)).blob()
        const baseMime = (blob.type || 'audio/webm').split(';')[0].trim().toLowerCase()
        const ext =
          baseMime.includes('mp4') || baseMime.includes('m4a')
            ? 'm4a'
            : baseMime.includes('ogg')
              ? 'ogg'
              : baseMime.includes('wav')
                ? 'wav'
                : 'webm'
        const cleanBlob = new Blob([blob], { type: baseMime })
        form.append('file', cleanBlob, `set.${ext}`)
      } else {
        form.append('file', {
          uri,
          name: 'set.m4a',
          type: 'audio/mp4',
        } as unknown as Blob)
      }
      if (languageCode) form.append('language_code', languageCode)
      if (exercise) form.append('exercise', exercise)
      form.append('purpose', purpose)
      const controller = new AbortController()
      request.current = controller
      timeout = setTimeout(() => controller.abort(), 30000)
      let ok = false
      let data: { transcript?: string; text?: string; error?: string } = {}
      if (Platform.OS === 'web') {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          body: form,
          signal: controller.signal,
        })
        ok = res.ok
        data = await res.json()
      } else {
        const r = await postAudio(endpoint, token, form, controller.signal)
        ok = r.ok
        data = r.data
      }
      if (!active()) return
      if (!ok) throw Error(data.error || 'Speech is unavailable.')
      const rawData = data as { text?: string; transcript?: string }
      const heard =
        typeof rawData.text === 'string'
          ? rawData.text
          : typeof rawData.transcript === 'string'
            ? rawData.transcript
            : ''
      setTranscript(heard)
      if (purpose !== 'set') {
        if (heard && onNote) onNote(heard)
        else if (!heard) setMessage('Didn’t catch that. Try again.')
        return
      }
      const parsed = parseSet(heard)
      if (parsed && autoConfirm) {
        setDraft(null)
        onLog(parsed.weight, parsed.reps)
        return
      }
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
        heardSpeech.current = false
        silentSince.current = 0
        setPhase('recording')
        timer.current = setTimeout(
          () => void stop(),
          purpose === 'ask' ? 8000 : 10000,
        )
        vad.current = setInterval(() => {
          if (!recording.current) return
          const db = recorder.getStatus().metering
          if (typeof db !== 'number') return
          if (db > -38) {
            heardSpeech.current = true
            silentSince.current = 0
          } else if (heardSpeech.current && db < -45) {
            if (!silentSince.current) silentSince.current = Date.now()
            else if (Date.now() - silentSince.current > 850) void stop()
          }
        }, 180)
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
        secondary={phase !== 'recording'}
        icon={phase === 'recording' ? 'stop-circle-outline' : 'mic-outline'}
        title={
          phase === 'recording'
            ? 'Tap to send'
            : phase === 'sending'
              ? 'Transcribing…'
              : phase === 'preparing'
                ? 'Starting mic…'
                : purpose === 'note'
                  ? 'Dictate workout note'
                  : purpose === 'ask'
                    ? 'Talk to gym bro'
                    : 'Say your set'
        }
        disabled={phase === 'sending' || phase === 'preparing'}
        onPress={phase === 'recording' ? stop : start}
      />
      <Text style={s.body}>
        {phase === 'recording'
          ? 'Listening… tap “Tap to send” when done'
          : hint ??
            (purpose === 'note'
              ? 'Speak freely, e.g. “Left knee felt tight, bump bench next time.”'
              : purpose === 'ask'
                ? 'Speak or type below in English, Hinglish, or 10 Indian languages.'
                : 'Try “Bees kilo, dus reps.” Audio is sent to Sarvam for transcription.')}
      </Text>
      {!hideTranscript && !!transcript && (
        <Text style={s.body}>Heard “{transcript}”</Text>
      )}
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
