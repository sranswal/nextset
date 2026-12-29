import { useEffect, useState } from 'react'
import { View, Text, Switch } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { showAlert } from '@/components/AppDialog'
import { VoiceSet } from '@/components/VoiceSet'
import { useAuthStore } from '@/stores/authStore'
import { useWorkoutStore as store } from '@/stores/workoutStore'
import { getProfile, updateProfile } from '@/services/profile/profileService'
import {
  defaults,
  goals,
  levels,
  rotation,
  plan,
  type Preferences,
} from '@/constants/training'
import {
  BRO_PERSONALITIES,
  BRO_TIERS,
  defaultBro,
  resolveBro,
} from '@/constants/gymbro'
import { COACH_LANGUAGES, getCoachLanguage } from '@/constants/languages'
import {
  Page,
  Head,
  Action,
  Field,
  Round,
  Tap,
  Bar,
  Icon,
  c,
  s,
  type IconName,
} from '@/components/Kit'
import { useCoach } from '@/components/coach'
import { AvatarSelector } from '@/components/profile/AvatarSelector'
import { signOut } from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { switchWorkoutAccount } from '@/stores/workoutStore'
const descriptions = [
  'Focus on controlled sets of 8–12.',
  'Start with the big lifts and take longer rests.',
  'Make time for repeatable sessions.',
  'Build a regular movement routine.',
  'Keep your current training rhythm.',
  'Mix upper and lower body work.',
]
const icons: IconName[] = [
  'fitness-outline',
  'barbell-outline',
  'repeat',
  'flame-outline',
  'pulse',
  'flash-outline',
]
export default function Onboarding() {
  const user = useAuthStore((s) => s.user)!
  const existing = store((s) => s.prefs)
  const [p, set] = useState<Preferences>(
    existing ?? { ...defaults, name: user?.email?.split('@')[0] ?? '' },
  )
  const [step, go] = useState(0)
  const [voiceReply, setVoiceReply] = useState('')
  const { speak, silence, playAudio } = useCoach()
  function change(patch: Partial<Preferences>) {
    set((old) => ({ ...old, ...patch }))
  }
  async function handleVoiceOnboard(transcript: string) {
    const voiceEndpoint = Constants.expoConfig?.extra?.voiceEndpoint as
      | string
      | undefined
    if (!voiceEndpoint) return
    const endpoint = voiceEndpoint.replace(/\/voice\/set$/, '/voice/assistant')
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'onboard',
          transcript,
          languageCode: p.language || 'hi-IN',
          speak: p.voice,
        }),
      })
      if (!res.ok) return
      const data = (await res.json()) as {
        goal?: string
        level?: string
        days?: number
        gym?: boolean
        languageCode?: string
        broGender?: 'male' | 'female'
        reply?: string
        audioBase64?: string | null
      }
      change({
        ...(data.goal ? { goal: data.goal } : {}),
        ...(data.level ? { level: data.level } : {}),
        ...(data.days ? { days: Math.max(2, Math.min(6, Number(data.days))) } : {}),
        ...(typeof data.gym === 'boolean' ? { gym: data.gym } : {}),
        ...(data.languageCode ? { language: data.languageCode } : {}),
        ...(data.broGender ? { bro: defaultBro(data.broGender) } : {}),
      })
      if (data.reply) setVoiceReply(data.reply)
      if (p.voice && data.audioBase64) playAudio(data.audioBase64)
    } catch {}
  }
  useEffect(() => {
    if (existing || user?.guest || !user) return
    let alive = true
    getProfile(user.id)
      .then((data) => {
        if (alive && data.onboarding_completed)
          set((old) => ({
            ...old,
            name:
              old.name === user.email.split('@')[0]
                ? (data.name ?? old.name)
                : old.name,
            goal:
              old.goal === defaults.goal ? (data.goal ?? old.goal) : old.goal,
            level: data.experience_level ?? old.level,
            avatar: data.avatar_id ?? undefined,
            height: data.height_cm ?? undefined,
            weight: data.weight_kg ?? undefined,
          }))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  if (!user) return null
  const first = rotation(p)[0]
  const preview = plan(p, first.id)
  function finish() {
    silence()
    const prefs = { ...p, name: p.name.trim() || 'Athlete' }
    const state = store.getState()
    const keep =
      state.isWorkoutActive ||
      !!(
        existing &&
        existing.gym === p.gym &&
        existing.days === p.days &&
        existing.level === p.level
      )
    store.setState({
      prefs,
      activeWorkoutId: keep ? state.activeWorkoutId : first.id,
      quick: state.isWorkoutActive && state.quick,
    })
    if (!user.guest)
      void updateProfile(user.id, {
        name: prefs.name,
        goal: p.goal,
        experience_level: p.level,
        avatar_id: p.avatar ?? 'avatar_1',
        onboarding_completed: true,
        ...(p.weight ? { weight_kg: p.weight } : {}),
        ...(p.height ? { height_cm: p.height } : {}),
      }).catch(() =>
        showAlert(
          'Saved on this device',
          'Cloud profile update failed. Open your plan and save again to retry.',
        ),
      )
    router.replace('/home')
  }
  function options(
    items: (string | number)[],
    value: string | number,
    choose: (v: any) => void,
  ) {
    return (
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {items.map((i) => (
          <Tap
            key={i}
            onPress={() => choose(i)}
            style={{
              flexGrow: 1,
              paddingHorizontal: 10,
              paddingVertical: 15,
              alignItems: 'center',
              backgroundColor: value === i ? c.primary : c.surface2,
              borderRadius: 14,
            }}
          >
            <Text
              style={{
                fontFamily: 'Bold',
                fontSize: 14,
                color: value === i ? c.background : c.text,
              }}
            >
              {i}
            </Text>
          </Tap>
        ))}
      </View>
    )
  }
  function back() {
    if (step) {
      silence()
      go(step - 1)
      return
    }
    if (existing) {
      router.canGoBack() ? router.back() : router.replace('/home')
      return
    }
    if (user.guest) {
      switchWorkoutAccount()
      useAuthStore.setState({ user: null })
    } else void signOut(auth)
  }
  return (
    <Page
      key={step}
      footer={
        <Action
          title={
            step === 2
              ? existing
                ? 'Save plan'
                : 'See my workout'
              : 'Continue'
          }
          icon="arrow-forward"
          onPress={() => (step === 2 ? finish() : go(step + 1))}
        />
      }
    >
      <View style={s.between}>
        <Round label="Back" name="arrow-back" onPress={back} />
        <View style={{ flex: 1 }}>
          <Bar value={(step + 1) / 3} />
        </View>
        <Text style={s.small}>0{step + 1} / 03</Text>
      </View>
      <Head>
        {
          [
            'What brings\nyou here?',
            'Make it fit\nyour week.',
            'Meet your\ngym partner.',
          ][step]
        }
      </Head>
      {step === 0 ? (
        <>
          <View style={[s.card, { borderWidth: 1, borderColor: c.primary + '55', gap: 8 }]}>
            <Text style={[s.small, { color: c.primary }]}>
              🎙️ Voice-First Setup (Optional)
            </Text>
            <Text style={s.body}>
              Say your goal, level, days &amp; language — e.g. “Beginner, build muscle 4 days in Hindi, pair me with Rhea.”
            </Text>
            {!!voiceReply && (
              <Text style={[s.body, { color: c.text }]}>{voiceReply}</Text>
            )}
            <VoiceSet
              purpose="note"
              hint="Tap and describe your goal, days per week, language & Gym Bro."
              languageCode={p.language}
              onRecord={silence}
              onLog={() => {}}
              onNote={(t) => void handleVoiceOnboard(t)}
            />
          </View>
          <Field
            value={p.name}
            placeholder="First name (optional)"
            maxLength={25}
            onChangeText={(name) => change({ name })}
          />
          <Text style={s.small}>Your main goal</Text>
          {goals.map((goal, i) => (
            <Tap
              key={goal}
              onPress={() => change({ goal })}
              style={{
                ...s.row,
                backgroundColor: goal === p.goal ? '#272D1C' : c.surface,
                borderRadius: 19,
                padding: 15,
                borderWidth: 1,
                borderColor: goal === p.goal ? c.primary : c.surface,
              }}
            >
              <Icon
                name={icons[i]}
                size={26}
                color={goal === p.goal ? c.primary : c.text}
              />
              <View style={{ flex: 1 }}>
                <Text style={s.sub}>{goal}</Text>
                <Text style={s.body}>{descriptions[i]}</Text>
              </View>
              <Icon
                name={goal === p.goal ? 'checkmark-circle' : 'ellipse-outline'}
                color={goal === p.goal ? c.primary : c.border}
              />
            </Tap>
          ))}
        </>
      ) : step === 1 ? (
        <>
          <Text style={s.small}>Training experience</Text>
          {options(levels, p.level, (level) => change({ level }))}
          <Text style={s.small}>Days per week</Text>
          {options([2, 3, 4, 5], p.days, (days) => change({ days }))}
          <Text style={s.small}>Minutes available</Text>
          {options([10, 20, 35, 60], p.minutes, (minutes) =>
            change({ minutes }),
          )}
          <Text style={s.small}>Equipment</Text>
          {options(
            ['Full gym', 'Bodyweight'],
            p.gym ? 'Full gym' : 'Bodyweight',
            (v) => change({ gym: v === 'Full gym' }),
          )}
          <View style={s.card}>
            <Text style={s.small}>First session</Text>
            <Text style={s.sub}>
              {preview.name} · {preview.steps.length} exercises
            </Text>
            <Text style={s.body}>
              {p.days} training days each week. Rest days count as part of the
              plan.
            </Text>
          </View>
        </>
      ) : (
        <>
          <View style={s.card}>
            <View style={s.between}>
              <Icon name="headset" color={c.primary} size={32} />
              <Switch
                accessibilityLabel="Spoken coaching"
                value={p.voice}
                trackColor={{ true: c.primary }}
                onValueChange={(voice) => {
                  change({ voice })
                  if (!voice) silence()
                }}
              />
            </View>
            <Text style={s.sub}>Spoken coaching</Text>
            <Text style={s.body}>
              Hear short coaching cues in {getCoachLanguage(p.language).label}{' '}
              (11 English &amp; Indian voices) between sets and when rest ends.
              Music stays yours.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {COACH_LANGUAGES.map((lang) => {
                const active = getCoachLanguage(p.language).code === lang.code
                return (
                  <Tap
                    key={lang.code}
                    onPress={() => change({ language: lang.code })}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: active ? c.primary : c.surface2,
                      borderWidth: 1,
                      borderColor: active ? c.primary : c.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: 'Bold',
                        color: active ? c.background : c.text,
                      }}
                    >
                      {lang.native}
                    </Text>
                  </Tap>
                )
              })}
            </View>
            <Action
              secondary
              icon="volume-high-outline"
              title="Preview voice"
              onPress={() => speak('start', true)}
            />
          </View>
          <View style={s.card}>
            <Text style={s.sub}>Your Gym Bro</Text>
            <Text style={s.small}>Your gender</Text>
            {options(
              ['Male', 'Female', 'Other'],
              p.userGender === 'female'
                ? 'Female'
                : p.userGender === 'other'
                  ? 'Other'
                  : 'Male',
              (v) =>
                change({
                  userGender:
                    v === 'Female'
                      ? 'female'
                      : v === 'Other'
                        ? 'other'
                        : 'male',
                }),
            )}
            <Text style={s.small}>Gym Bro gender</Text>
            {options(
              ['Male', 'Female'],
              resolveBro(p.bro).broGender === 'female' ? 'Female' : 'Male',
              (v) => {
                const g = v === 'Female' ? 'female' : 'male'
                const cur = resolveBro(p.bro)
                const isDefaultName =
                  cur.broName === 'Kabir' || cur.broName === 'Rhea'
                change({
                  bro: {
                    ...cur,
                    broGender: g,
                    broName: isDefaultName ? defaultBro(g).broName : cur.broName,
                    broAvatar: g === 'female' ? 'avatar_5' : 'avatar_1',
                  },
                })
              },
            )}
            <Text style={s.small}>Gym Bro name</Text>
            <Field
              placeholder="Kabir or Rhea"
              value={resolveBro(p.bro).broName}
              onChangeText={(broName) =>
                change({ bro: { ...resolveBro(p.bro), broName } })
              }
            />
            <Text style={s.small}>Personality</Text>
            {options(
              BRO_PERSONALITIES.map((x) => x.label),
              BRO_PERSONALITIES.find(
                (x) => x.id === resolveBro(p.bro).broPersonality,
              )?.label ?? 'Tough Love',
              (label) => {
                const found = BRO_PERSONALITIES.find((x) => x.label === label)
                if (found)
                  change({
                    bro: { ...resolveBro(p.bro), broPersonality: found.id },
                  })
              },
            )}
            <Text style={s.small}>Strength level</Text>
            {options(
              BRO_TIERS.map((x) => x.label),
              BRO_TIERS.find((x) => x.id === resolveBro(p.bro).broTier)?.label ??
                'Stronger than me',
              (label) => {
                const found = BRO_TIERS.find((x) => x.label === label)
                if (found)
                  change({ bro: { ...resolveBro(p.bro), broTier: found.id } })
              },
            )}
          </View>
          <Text style={s.small}>Your first week</Text>
          <Head style={{ fontSize: 35, lineHeight: 38, color: c.primary }}>
            {p.days} days · {p.minutes} min
          </Head>
          <Text style={s.body}>
            {p.goal} / {p.level} / {p.gym ? 'Gym' : 'Bodyweight'}
          </Text>
          <Text style={s.small}>Your avatar</Text>
          <AvatarSelector
            selectedAvatarId={p.avatar ?? 'avatar_1'}
            onSelect={(avatar) => change({ avatar })}
          />
          <View style={s.row}>
            {(['height', 'weight'] as const).map((key, i) => (
              <View key={key} style={{ flex: 1, gap: 8 }}>
                <Text style={s.small}>
                  {i ? 'Weight (kg)' : 'Height (cm)'}
                </Text>
                <Field
                  keyboardType="decimal-pad"
                  placeholder={i ? 'e.g. 72' : 'e.g. 175'}
                  defaultValue={p[key]?.toString()}
                  onChangeText={(v) =>
                    change({
                      [key]: Number.isFinite(+v) && +v > 0 ? +v : undefined,
                    })
                  }
                />
              </View>
            ))}
          </View>
          <Text style={s.body}>
            Schedule, equipment and audio settings stay on this device.
          </Text>
        </>
      )}
    </Page>
  )
}
