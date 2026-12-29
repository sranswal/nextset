import { useState } from 'react'
import { Text, View } from 'react-native'
import { router } from 'expo-router'
import { useAuthStore } from '@/stores/authStore'
import { useWorkoutStore as store } from '@/stores/workoutStore'
import {
  BRO_PERSONALITIES,
  BRO_TIERS,
  defaultBro,
  resolveBro,
  type GymBroConfig,
} from '@/constants/gymbro'
import { COACH_LANGUAGES, getCoachLanguage } from '@/constants/languages'
import { GymBroAvatar } from '@/components/GymBroAvatar'
import { Action, Field, Head, Page, Round, Tap, c, s } from '@/components/Kit'

export default function EditBro() {
  const user = useAuthStore((st) => st.user)
  const existing = store((st) => st.prefs)
  const [bro, setBro] = useState<GymBroConfig>(() => resolveBro(existing?.bro))
  const [language, setLanguage] = useState<string>(
    existing?.language ?? 'hi-IN',
  )

  if (!user || !existing) return null

  function options(
    items: string[],
    value: string,
    choose: (v: string) => void,
  ) {
    return (
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {items.map((item) => (
          <Tap
            key={item}
            onPress={() => choose(item)}
            style={{
              flexGrow: 1,
              paddingHorizontal: 10,
              paddingVertical: 12,
              alignItems: 'center',
              backgroundColor: value === item ? c.primary : c.surface2,
              borderRadius: 14,
            }}
          >
            <Text
              style={{
                fontFamily: 'Bold',
                fontSize: 13,
                color: value === item ? c.background : c.text,
              }}
            >
              {item}
            </Text>
          </Tap>
        ))}
      </View>
    )
  }

  function save() {
    if (!existing) return
    store.setState({
      prefs: {
        ...existing,
        bro: {
          ...bro,
          broName: bro.broName.trim() || defaultBro(bro.broGender).broName,
        },
        language,
      },
    })
    router.canGoBack() ? router.back() : router.replace('/home')
  }

  const personalityInfo = BRO_PERSONALITIES.find(
    (x) => x.id === bro.broPersonality,
  )
  const tierInfo = BRO_TIERS.find((x) => x.id === bro.broTier)

  return (
    <Page
      footer={<Action title="Save Gym Bro" icon="checkmark" onPress={save} />}
    >
      <View style={s.between}>
        <Round
          label="Back"
          name="arrow-back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/home')
          }
        />
        <Text style={[s.small, { color: c.primary }]}>Gym Bro</Text>
      </View>
      <Head>Customize {bro.broName.trim() || defaultBro(bro.broGender).broName}</Head>

      <GymBroAvatar
        bro={bro}
        emotion={
          bro.broPersonality === 'roast'
            ? 'roasting'
            : bro.broPersonality === 'hype'
              ? 'hyped'
              : bro.broPersonality === 'science'
                ? 'focused'
                : 'proud'
        }
        line={personalityInfo?.desc ?? 'Ready to spot every set.'}
      />

      <View style={s.card}>
        <Text style={s.small}>Partner gender</Text>
        {options(
          ['Male', 'Female'],
          bro.broGender === 'female' ? 'Female' : 'Male',
          (v) => {
            const g = v === 'Female' ? 'female' : 'male'
            const isDefaultName =
              bro.broName === 'Kabir' || bro.broName === 'Rhea'
            setBro((prev) => ({
              ...prev,
              broGender: g,
              broName: isDefaultName ? defaultBro(g).broName : prev.broName,
              broAvatar: g === 'female' ? 'avatar_5' : 'avatar_1',
            }))
          },
        )}
        <Text style={s.small}>Name</Text>
        <Field
          placeholder="Kabir or Rhea"
          maxLength={24}
          value={bro.broName}
          onChangeText={(broName) => setBro((prev) => ({ ...prev, broName }))}
        />
        <Text style={s.small}>Personality</Text>
        {options(
          BRO_PERSONALITIES.map((x) => x.label),
          personalityInfo?.label ?? 'Tough Love',
          (label) => {
            const found = BRO_PERSONALITIES.find((x) => x.label === label)
            if (found)
              setBro((prev) => ({ ...prev, broPersonality: found.id }))
          },
        )}
        <Text style={s.body}>{personalityInfo?.desc}</Text>
        <Text style={s.small}>Strength level</Text>
        {options(
          BRO_TIERS.map((x) => x.label),
          tierInfo?.label ?? 'Stronger than me',
          (label) => {
            const found = BRO_TIERS.find((x) => x.label === label)
            if (found) setBro((prev) => ({ ...prev, broTier: found.id }))
          },
        )}
        <Text style={s.body}>{tierInfo?.desc}</Text>
      </View>

      <View style={s.card}>
        <Text style={s.small}>
          Voice language ({getCoachLanguage(language).label})
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {COACH_LANGUAGES.map((lang) => {
            const active = getCoachLanguage(language).code === lang.code
            return (
              <Tap
                key={lang.code}
                onPress={() => setLanguage(lang.code)}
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
