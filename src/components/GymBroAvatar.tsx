import { useEffect, useRef } from 'react'
import { Animated, Image, Text, View } from 'react-native'
import { AVATARS } from '@/constants/avatars'
import {
  BRO_PERSONALITIES,
  BRO_TIERS,
  type BroEmotion,
  type GymBroConfig,
} from '@/constants/gymbro'
import { c, s } from '@/components/Kit'

const EMOTION_META: Record<BroEmotion, { label: string; color: string }> = {
  hyped: { label: '🔥 HYPED', color: c.primary },
  proud: { label: '💪 PROUD', color: c.primary },
  roasting: { label: '🤨 ROASTING', color: c.danger },
  focused: { label: '⚡ LOCKED IN', color: c.lilac },
}

export function GymBroAvatar({
  bro,
  emotion,
  line,
  asking,
}: {
  bro: GymBroConfig
  emotion: BroEmotion
  line: string
  asking?: boolean
}) {
  const pulse = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
          duration: asking ? 500 : 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: asking ? 500 : 1200,
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [asking, pulse])

  const meta = EMOTION_META[emotion]
  const persona = BRO_PERSONALITIES.find((p) => p.id === bro.broPersonality)
  const tier = BRO_TIERS.find((t) => t.id === bro.broTier)
  const avatarKey =
    bro.broAvatar ?? (bro.broGender === 'female' ? 'avatar_5' : 'avatar_1')

  return (
    <View
      style={[
        s.card,
        {
          borderWidth: 1,
          borderColor: meta.color + '55',
          gap: 10,
        },
      ]}
    >
      <View style={s.row}>
        <View style={{ width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute',
              width: 54,
              height: 54,
              borderRadius: 27,
              borderWidth: 2,
              borderColor: meta.color,
              opacity: 0.75,
              transform: [{ scale: pulse }],
            }}
          />
          <Image
            source={AVATARS[avatarKey]}
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: c.lilac,
            }}
          />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={s.between}>
            <Text style={s.sub}>{bro.broName}</Text>
            <Text style={[s.small, { color: meta.color }]}>
              {asking ? 'THINKING…' : meta.label}
            </Text>
          </View>
          <Text style={[s.body, { fontSize: 11 }]}>
            {persona?.label} · {tier?.label}
          </Text>
        </View>
      </View>
      <Text style={[s.body, { color: c.text }]}>
        {asking
          ? `${bro.broName} is thinking…`
          : line || 'Take this set at your own pace.'}
      </Text>
    </View>
  )
}
