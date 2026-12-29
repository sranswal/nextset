import { useState } from 'react'
import { Text, View } from 'react-native'
import { router } from 'expo-router'
import { showAlert } from '@/components/AppDialog'
import { useAuthStore } from '@/stores/authStore'
import { useWorkoutStore as store } from '@/stores/workoutStore'
import { updateProfile } from '@/services/profile/profileService'
import {
  defaults,
  goals,
  levels,
  plan,
  rotation,
  type Preferences,
} from '@/constants/training'
import {
  BRO_PERSONALITIES,
  BRO_TIERS,
  defaultBro,
  resolveBro,
} from '@/constants/gymbro'
import { COACH_LANGUAGES, getCoachLanguage } from '@/constants/languages'
import { Action, Field, Head, Page, Round, Tap, c, s } from '@/components/Kit'
import { AvatarSelector } from '@/components/profile/AvatarSelector'

export default function EditProfile() {
  const user = useAuthStore((st) => st.user)
  const existing = store((st) => st.prefs)
  const [p, set] = useState<Preferences>(
    existing ?? { ...defaults, name: user?.email?.split('@')[0] ?? '' },
  )
  const [heightText, setHeightText] = useState(
    existing?.height ? String(existing.height) : '',
  )
  const [weightText, setWeightText] = useState(
    existing?.weight ? String(existing.weight) : '',
  )

  if (!user) return null

  function change(patch: Partial<Preferences>) {
    set((old) => ({ ...old, ...patch }))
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
              paddingVertical: 12,
              alignItems: 'center',
              backgroundColor: value === i ? c.primary : c.surface2,
              borderRadius: 14,
            }}
          >
            <Text
              style={{
                fontFamily: 'Bold',
                fontSize: 13,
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

  function save() {
    if (!user) return
    const parsedHeight = Number(heightText)
    const parsedWeight = Number(weightText)
    const prefs: Preferences = {
      ...p,
      name: p.name.trim() || 'Athlete',
      height:
        Number.isFinite(parsedHeight) && parsedHeight > 0
          ? parsedHeight
          : undefined,
      weight:
        Number.isFinite(parsedWeight) && parsedWeight > 0
          ? parsedWeight
          : undefined,
    }
    const state = store.getState()
    const first = rotation(prefs)[0]
    const keep =
      state.isWorkoutActive ||
      !!(
        existing &&
        existing.gym === prefs.gym &&
        existing.days === prefs.days &&
        existing.level === prefs.level
      )
    store.setState({
      prefs,
      activeWorkoutId: keep ? state.activeWorkoutId : first.id,
      quick: state.isWorkoutActive && state.quick,
    })
    if (!user.guest) {
      void updateProfile(user.id, {
        name: prefs.name,
        goal: prefs.goal,
        experience_level: prefs.level,
        avatar_id: prefs.avatar ?? 'avatar_1',
        onboarding_completed: true,
        ...(prefs.weight ? { weight_kg: prefs.weight } : {}),
        ...(prefs.height ? { height_cm: prefs.height } : {}),
      }).catch(() =>
        showAlert(
          'Saved on this device',
          'Cloud profile update failed. Save again when connected.',
        ),
      )
    }
    router.canGoBack() ? router.back() : router.replace('/profile')
  }

  const bro = resolveBro(p.bro)
  const preview = plan(p, rotation(p)[0].id)

  return (
    <Page
      footer={<Action title="Save changes" icon="checkmark" onPress={save} />}
    >
      <View style={s.between}>
        <Round
          label="Back"
          name="arrow-back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/profile')
          }
        />
        <Text style={[s.small, { color: c.primary }]}>Edit Profile</Text>
      </View>
      <Head>Profile &amp; Plan</Head>

      <View style={s.card}>
        <Text style={s.sub}>Identity &amp; Body Stats</Text>
        <Text style={s.small}>Name</Text>
        <Field
          value={p.name}
          placeholder="Your name"
          maxLength={25}
          onChangeText={(name) => change({ name })}
        />
        <Text style={s.small}>Avatar</Text>
        <AvatarSelector
          selectedAvatarId={p.avatar ?? 'avatar_1'}
          onSelect={(avatar) => change({ avatar })}
        />
        <View style={s.row}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={s.small}>Height (cm)</Text>
            <Field
              keyboardType="decimal-pad"
              placeholder="e.g. 175"
              value={heightText}
              onChangeText={setHeightText}
            />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={s.small}>Weight (kg)</Text>
            <Field
              keyboardType="decimal-pad"
              placeholder="e.g. 72"
              value={weightText}
              onChangeText={setWeightText}
            />
          </View>
        </View>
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
      </View>

      <View style={s.card}>
        <Text style={s.sub}>Training Plan</Text>
        <Text style={s.small}>Goal</Text>
        {options(goals, p.goal, (goal) => change({ goal }))}
        <Text style={s.small}>Experience</Text>
        {options(levels, p.level, (level) => change({ level }))}
        <Text style={s.small}>Days per week</Text>
        {options([2, 3, 4, 5], p.days, (days) => change({ days }))}
        <Text style={s.small}>Minutes per session</Text>
        {options([10, 20, 30, 35, 60], p.minutes, (minutes) =>
          change({ minutes }),
        )}
        <Text style={s.small}>Equipment</Text>
        {options(
          ['Full gym', 'Bodyweight'],
          p.gym ? 'Full gym' : 'Bodyweight',
          (v) => change({ gym: v === 'Full gym' }),
        )}
        <Text style={s.body}>
          Next session: {preview.name} · {preview.steps.length} exercises
        </Text>
      </View>

      <View style={s.card}>
        <Text style={s.sub}>Your Gym Bro</Text>
        <Text style={s.small}>Gym Bro gender</Text>
        {options(
          ['Male', 'Female'],
          bro.broGender === 'female' ? 'Female' : 'Male',
          (v) => {
            const g = v === 'Female' ? 'female' : 'male'
            const isDefaultName =
              bro.broName === 'Kabir' || bro.broName === 'Rhea'
            change({
              bro: {
                ...bro,
                broGender: g,
                broName: isDefaultName ? defaultBro(g).broName : bro.broName,
                broAvatar: g === 'female' ? 'avatar_5' : 'avatar_1',
              },
            })
          },
        )}
        <Text style={s.small}>Gym Bro name</Text>
        <Field
          placeholder="Kabir or Rhea"
          value={bro.broName}
          onChangeText={(broName) => change({ bro: { ...bro, broName } })}
        />
        <Text style={s.small}>Personality</Text>
        {options(
          BRO_PERSONALITIES.map((x) => x.label),
          BRO_PERSONALITIES.find((x) => x.id === bro.broPersonality)?.label ??
            'Tough Love',
          (label) => {
            const found = BRO_PERSONALITIES.find((x) => x.label === label)
            if (found) change({ bro: { ...bro, broPersonality: found.id } })
          },
        )}
        <Text style={s.small}>Strength level</Text>
        {options(
          BRO_TIERS.map((x) => x.label),
          BRO_TIERS.find((x) => x.id === bro.broTier)?.label ??
            'Stronger than me',
          (label) => {
            const found = BRO_TIERS.find((x) => x.label === label)
            if (found) change({ bro: { ...bro, broTier: found.id } })
          },
        )}
        <Text style={s.small}>
          Voice language ({getCoachLanguage(p.language).label})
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
      </View>
    </Page>
  )
}
