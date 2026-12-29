import { useState } from 'react'
import { Platform, View, Text } from 'react-native'
import Constants from 'expo-constants'
import * as DocumentPicker from 'expo-document-picker'
import { router } from 'expo-router'
import {
  Page,
  Head,
  Round,
  Icon,
  Tap,
  Field,
  Action,
  c,
  s,
} from '@/components/Kit'
import {
  useWorkoutStore as store,
  resolveExercise,
} from '@/stores/workoutStore'
import { choices, plan } from '@/constants/training'
import { EXERCISES } from '@/constants/exercises'
import { auth } from '@/services/firebase/client'

type DraftItem = { name: string; sets: number; reps: string }

export default function Library() {
  const {
    prefs,
    customWorkouts,
    activeWorkoutId,
    setActiveWorkout,
    addCustomWorkout,
    addCustomExercise,
    removeCustomWorkout,
    isWorkoutActive,
  } = store()
  const [chartText, setChartText] = useState('')
  const [parsed, setParsed] = useState<DraftItem[]>([])
  const [planTitle, setPlanTitle] = useState('Imported Chart')
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState('')

  const [focus, setFocus] = useState('')
  const [suggesting, setSuggesting] = useState(false)
  const [suggestNote, setSuggestNote] = useState('')

  const [customName, setCustomName] = useState('')
  const [exName, setExName] = useState('')
  const [exSets, setExSets] = useState('3')
  const [exReps, setExReps] = useState('8-10')
  const [variationOf, setVariationOf] = useState('')
  const [draftItems, setDraftItems] = useState<DraftItem[]>([])

  if (!prefs) return null

  async function importFile() {
    const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
      | string
      | undefined
    const user = auth.currentUser
    if (!voiceEndpoint || !user) {
      setNote('Sign in to upload charts with Sarvam Document AI.')
      return
    }
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      })
      if (picked.canceled || !picked.assets?.length) return
      const asset = picked.assets[0]
      if (asset.size && asset.size > 2 * 1024 * 1024) {
        setNote('Please pick an image or PDF under 2 MB.')
        return
      }
      setLoading(true)
      setNote('Scanning chart with Sarvam Document AI…')
      const token = await user.getIdToken()
      const endpoint = voiceEndpoint.replace(
        /\/voice\/set$/,
        '/voice/import-chart',
      )
      const form = new FormData()
      if (Platform.OS === 'web' && asset.file) {
        form.append('file', asset.file, asset.name || 'chart.png')
      } else {
        form.append('file', {
          uri: asset.uri,
          name: asset.name || 'chart.pdf',
          type: asset.mimeType || 'application/pdf',
        } as unknown as Blob)
      }
      if (prefs?.language) form.append('language_code', prefs.language)

      let ok = false
      let data: { exercises?: DraftItem[]; error?: string } = {}
      if (Platform.OS === 'web') {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          body: form,
        })
        ok = res.ok
        data = await res.json()
      } else {
        const res = await new Promise<{ ok: boolean; data: any }>(
          (resolve, reject) => {
            const xhr = new XMLHttpRequest()
            xhr.open('POST', endpoint)
            xhr.setRequestHeader('Authorization', 'Bearer ' + token)
            xhr.onload = () => {
              try {
                resolve({
                  ok: xhr.status >= 200 && xhr.status < 300,
                  data: JSON.parse(xhr.responseText || '{}'),
                })
              } catch {
                reject(Error('Invalid Document AI response.'))
              }
            }
            xhr.onerror = () => reject(Error('Could not upload chart.'))
            xhr.send(form)
          },
        )
        ok = res.ok
        data = res.data
      }
      if (!ok) throw Error(data.error || 'Could not parse file.')
      setPlanTitle(asset.name?.replace(/\.[^.]+$/, '') || 'Imported Chart')
      setParsed(Array.isArray(data.exercises) ? data.exercises : [])
      setNote(
        data.exercises?.length
          ? `Parsed ${data.exercises.length} exercises from ${asset.name}.`
          : 'No exercises found in that file.',
      )
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'File upload failed.')
    } finally {
      setLoading(false)
    }
  }

  async function importChart(sample?: string) {
    const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
      | string
      | undefined
    const user = auth.currentUser
    const text = (sample ?? chartText).trim()
    if (!text) {
      setNote('Paste your trainer’s workout chart first.')
      return
    }
    if (!voiceEndpoint || !user) {
      setNote('Sign in to parse charts with Sarvam Document AI.')
      return
    }
    setLoading(true)
    setNote('')
    try {
      const token = await user.getIdToken()
      const endpoint = voiceEndpoint.replace(
        /\/voice\/set$/,
        '/voice/import-chart',
      )
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({ text }),
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error || 'Could not parse chart.')
      setPlanTitle('Imported Chart')
      setParsed(Array.isArray(data.exercises) ? data.exercises : [])
      setNote(
        data.exercises?.length
          ? `Parsed ${data.exercises.length} exercises.`
          : 'No exercises found in that text.',
      )
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Chart import failed.')
    } finally {
      setLoading(false)
    }
  }

  async function suggestPlan() {
    const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
      | string
      | undefined
    const user = auth.currentUser
    if (!voiceEndpoint || !user) {
      setSuggestNote('Sign in to generate a plan with Sarvam 105B.')
      return
    }
    setSuggesting(true)
    setSuggestNote('')
    try {
      const token = await user.getIdToken()
      const endpoint = voiceEndpoint.replace(
        /\/voice\/set$/,
        '/voice/suggest-plan',
      )
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({
          goal: prefs!.goal,
          level: prefs!.level,
          minutes: prefs!.minutes,
          gym: prefs!.gym,
          focus: focus.trim() || `${prefs!.goal} session`,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error || 'Could not suggest plan.')
      setPlanTitle(data.name || 'Suggested Plan')
      setParsed(Array.isArray(data.exercises) ? data.exercises : [])
      setSuggestNote(
        `Suggested “${data.name}” (${data.exercises?.length ?? 0} exercises) — review & save below.`,
      )
    } catch (e) {
      setSuggestNote(
        e instanceof Error ? e.message : 'Plan suggestion failed.',
      )
    } finally {
      setSuggesting(false)
    }
  }

  function addDraftExercise() {
    const clean = exName.trim()
    if (!clean) return
    if (variationOf) {
      addCustomExercise(clean, prefs!.gym ? 'gym' : 'bodyweight', variationOf)
    }
    setDraftItems((prev) => [
      ...prev,
      {
        name: clean,
        sets: Math.max(1, Math.min(6, Number(exSets) || 3)),
        reps: exReps.trim() || '8-12',
      },
    ])
    setExName('')
    setVariationOf('')
  }

  const baseVariations = Object.values(EXERCISES).slice(0, 8)
  const goDone = () =>
    router.canGoBack() ? router.back() : router.replace('/home')

  return (
    <Page tab>
      <View style={s.between}>
        {router.canGoBack() ? (
          <Round name="arrow-back" label="Back" onPress={goDone} />
        ) : (
          <Text style={[s.small, { color: c.primary }]}>Plans &amp; Import</Text>
        )}
        <Text style={s.small}>{prefs.minutes} minute plan</Text>
      </View>
      <Head>Choose a workout</Head>
      {isWorkoutActive && (
        <Text style={s.body}>Finish your active workout before switching.</Text>
      )}
      {[...(customWorkouts ?? []), ...choices(prefs)].map((w) => {
        const isCustom = w.id.startsWith('custom-')
        const items = (
          isCustom ? w.steps : plan(prefs, w.id).steps
        ).filter((st) => st.type === 'exercise')
        return (
          <Tap
            key={w.id}
            disabled={isWorkoutActive}
            style={{
              ...s.card,
              borderWidth: 1,
              borderColor: activeWorkoutId === w.id ? c.primary : c.surface,
            }}
            onPress={() => {
              setActiveWorkout(w.id)
              goDone()
            }}
          >
            <View style={s.between}>
              <Text style={s.sub}>{w.name}</Text>
              <Icon
                name={
                  activeWorkoutId === w.id
                    ? 'checkmark-circle'
                    : 'arrow-forward'
                }
                color={c.primary}
              />
            </View>
            <Text style={s.body}>
              {items
                .map((e) => resolveExercise(e.exerciseId)?.name ?? e.exerciseId)
                .join(' · ')}
            </Text>
            <View style={s.between}>
              <Text style={[s.small, { color: c.lilac }]}>
                {items.length} exercises /{' '}
                {items.reduce((sum, e) => sum + e.sets, 0)} sets
              </Text>
              {isCustom && !isWorkoutActive && (
                <Tap onPress={() => removeCustomWorkout(w.id)}>
                  <Text style={[s.small, { color: c.danger }]}>Remove</Text>
                </Tap>
              )}
            </View>
          </Tap>
        )
      })}

      <View style={s.card}>
        <Text style={s.sub}>Suggest a plan (Sarvam 105B)</Text>
        <Text style={s.body}>
          Generate a tailored plan for your {prefs.goal.toLowerCase()} goal and{' '}
          {prefs.gym ? 'gym' : 'bodyweight'} setup.
        </Text>
        <Field
          placeholder="Focus (e.g. 25-min Upper Push, knee-friendly legs)"
          value={focus}
          onChangeText={setFocus}
        />
        <Action
          title={suggesting ? 'Generating plan…' : 'Suggest plan with AI'}
          icon="sparkles"
          disabled={suggesting}
          onPress={() => void suggestPlan()}
        />
        {!!suggestNote && <Text style={s.body}>{suggestNote}</Text>}
      </View>

      <View style={s.card}>
        <Text style={s.sub}>Import trainer chart (Sarvam)</Text>
        <Text style={s.body}>
          Upload a photo or PDF of your trainer’s chart, or paste text below.
        </Text>
        <Action
          title={loading ? 'Scanning chart…' : 'Upload Photo / PDF'}
          icon="document-attach-outline"
          disabled={loading}
          onPress={() => void importFile()}
        />
        <Field
          multiline
          placeholder="e.g. Incline Press 3x10, Lat Pulldown 3x12…"
          value={chartText}
          onChangeText={setChartText}
          style={{ minHeight: 72, textAlignVertical: 'top' }}
        />
        <Action
          secondary
          title={loading ? 'Parsing chart…' : 'Parse pasted text'}
          disabled={loading}
          onPress={() => void importChart()}
        />
        <Tap
          onPress={() =>
            void importChart(
              '1. Incline Dumbbell Press 3x8-10\n2. Lat Pulldown 3x10-12\n3. Romanian Deadlift 3x8',
            )
          }
        >
          <Text style={[s.link, { textAlign: 'center' }]}>
            Try sample trainer chart
          </Text>
        </Tap>
        {!!note && <Text style={s.body}>{note}</Text>}
        {parsed.map((item, idx) => (
          <View key={idx} style={s.between}>
            <Text style={[s.body, { color: c.text }]}>{item.name}</Text>
            <Text style={s.small}>
              {item.sets} × {item.reps}
            </Text>
          </View>
        ))}
        {!!parsed.length && (
          <Action
            title={`Save & use “${planTitle}”`}
            icon="checkmark"
            disabled={isWorkoutActive}
            onPress={() => {
              addCustomWorkout(planTitle, parsed)
              goDone()
            }}
          />
        )}
      </View>

      <View style={s.card}>
        <Text style={s.sub}>Create custom plan &amp; exercises</Text>
        <Field
          placeholder="Plan name (e.g. Push Day A)"
          value={customName}
          onChangeText={setCustomName}
        />
        <Field
          placeholder="Exercise name (existing or new custom)"
          value={exName}
          onChangeText={setExName}
        />
        <View style={s.row}>
          <Field
            style={{ flex: 1 }}
            keyboardType="number-pad"
            placeholder="Sets (3)"
            value={exSets}
            onChangeText={setExSets}
          />
          <Field
            style={{ flex: 1 }}
            placeholder="Reps (8-10)"
            value={exReps}
            onChangeText={setExReps}
          />
        </View>
        <Text style={s.small}>Optional: link as variation of</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {baseVariations.map((ex) => {
            const active = variationOf === ex.id
            return (
              <Tap
                key={ex.id}
                onPress={() => setVariationOf(active ? '' : ex.id)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: active ? c.lilac : c.background,
                  borderWidth: 1,
                  borderColor: active ? c.lilac : c.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    color: active ? c.background : c.textMuted,
                  }}
                >
                  {ex.name}
                </Text>
              </Tap>
            )
          })}
        </View>
        <Action
          secondary
          title="Add exercise to plan"
          icon="add"
          onPress={addDraftExercise}
        />
        {draftItems.map((item, idx) => (
          <View key={idx} style={s.between}>
            <Text style={[s.body, { color: c.text }]}>{item.name}</Text>
            <Text style={s.small}>
              {item.sets} × {item.reps}
            </Text>
          </View>
        ))}
        {!!draftItems.length && (
          <Action
            title="Save custom plan"
            icon="checkmark"
            disabled={isWorkoutActive}
            onPress={() => {
              addCustomWorkout(customName || 'Custom Plan', draftItems)
              goDone()
            }}
          />
        )}
      </View>
    </Page>
  )
}
