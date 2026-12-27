import { useEffect, useRef } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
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
  isResting,
  prBadge,
}: {
  bro: GymBroConfig
  emotion: BroEmotion
  line: string
  asking?: boolean
  isResting?: boolean
  prBadge?: string | null
}) {
  const pulse = useRef(new Animated.Value(1)).current
  const bounce = useRef(new Animated.Value(0)).current
  const tilt = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
          duration: asking ? 420 : emotion === 'hyped' ? 650 : 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: asking ? 420 : emotion === 'hyped' ? 650 : 1200,
          useNativeDriver: true,
        }),
      ]),
    )

    const bounceAmp =
      emotion === 'hyped' || emotion === 'proud' ? -5 : isResting ? -2 : -3
    const bounceDur =
      emotion === 'hyped' ? 380 : emotion === 'proud' ? 520 : 950

    const bodyLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: bounceAmp,
          duration: bounceDur,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bounce, {
          toValue: 0,
          duration: bounceDur,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    )

    const tiltLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tilt, {
          toValue: emotion === 'roasting' ? 1 : 0.35,
          duration: emotion === 'roasting' ? 320 : 1100,
          useNativeDriver: true,
        }),
        Animated.timing(tilt, {
          toValue: emotion === 'roasting' ? -1 : -0.35,
          duration: emotion === 'roasting' ? 320 : 1100,
          useNativeDriver: true,
        }),
      ]),
    )

    pulseLoop.start()
    bodyLoop.start()
    tiltLoop.start()
    return () => {
      pulseLoop.stop()
      bodyLoop.stop()
      tiltLoop.stop()
    }
  }, [asking, bounce, emotion, isResting, pulse, tilt])

  const meta = EMOTION_META[emotion]
  const persona = BRO_PERSONALITIES.find((p) => p.id === bro.broPersonality)
  const tier = BRO_TIERS.find((t) => t.id === bro.broTier)
  const isFemale = bro.broGender === 'female'
  const shoulderW =
    bro.broTier === 'stronger' ? 30 : bro.broTier === 'beginner' ? 22 : 26
  const torsoX = 36 - shoulderW / 2
  const accent = isFemale ? c.lilac : c.primary
  const skin = '#E2A87E'
  const skinDark = '#BE825A'
  const hair = '#18181F'

  const rotate = tilt.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-4deg', '4deg'],
  })

  return (
    <View
      style={[
        s.card,
        {
          borderWidth: 1,
          borderColor: (prBadge ? c.primary : meta.color) + '66',
          gap: 10,
        },
      ]}
    >
      {!!prBadge && (
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: c.primary,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
          }}
        >
          <Text style={[s.small, { color: c.background }]}>
            🏆 {prBadge}
          </Text>
        </View>
      )}
      <View style={s.row}>
        <View
          style={{
            width: 72,
            height: 76,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Animated.View
            style={{
              position: 'absolute',
              width: 68,
              height: 68,
              borderRadius: 34,
              borderWidth: 2,
              borderColor: meta.color,
              backgroundColor: meta.color + '14',
              opacity: 0.85,
              transform: [{ scale: pulse }],
            }}
          />
          <Animated.View
            style={{
              transform: [{ translateY: bounce }, { rotate }],
            }}
          >
            <Svg width={72} height={74} viewBox="0 0 72 74">
              {isFemale && (
                <Path
                  d="M46 16 C56 14 58 26 51 32 C49 26 48 22 45 20 Z"
                  fill={hair}
                />
              )}
              <Rect x={24} y={10} width={24} height={22} rx={7} fill={skin} />
              <Rect x={24} y={10} width={24} height={7} rx={4} fill={hair} />
              {emotion === 'roasting' ? (
                <G>
                  <Path d="M29 20 L34 22" stroke="#111" strokeWidth={2} strokeLinecap="round" />
                  <Path d="M43 20 L38 22" stroke="#111" strokeWidth={2} strokeLinecap="round" />
                  <Circle cx={31.5} cy={23} r={1.6} fill="#111" />
                  <Circle cx={40.5} cy={23} r={1.6} fill="#111" />
                  <Path d="M33 28 L39 27" stroke="#111" strokeWidth={1.6} strokeLinecap="round" />
                </G>
              ) : emotion === 'hyped' || emotion === 'proud' ? (
                <G>
                  <Circle cx={31.5} cy={21.5} r={1.8} fill="#111" />
                  <Circle cx={40.5} cy={21.5} r={1.8} fill="#111" />
                  <Path
                    d="M32 26 Q36 30 40 26"
                    stroke="#111"
                    strokeWidth={1.8}
                    fill="none"
                    strokeLinecap="round"
                  />
                </G>
              ) : (
                <G>
                  <Circle cx={31.5} cy={21.5} r={1.7} fill="#111" />
                  <Circle cx={40.5} cy={21.5} r={1.7} fill="#111" />
                  <Path d="M33 27 L39 27" stroke="#111" strokeWidth={1.6} strokeLinecap="round" />
                </G>
              )}
              <Rect x={32} y={31} width={8} height={5} fill={skinDark} />
              <Rect
                x={torsoX}
                y={35}
                width={shoulderW}
                height={isFemale ? 20 : 24}
                rx={6}
                fill={accent}
              />
              {isFemale ? (
                <G>
                  <Rect x={torsoX + 3} y={53} width={shoulderW - 6} height={5} fill={skinDark} />
                  <Rect x={torsoX + 1} y={58} width={shoulderW - 2} height={14} rx={4} fill="#1C1C26" />
                </G>
              ) : (
                <Rect x={torsoX + 1} y={58} width={shoulderW - 2} height={14} rx={4} fill="#252532" />
              )}
              {emotion === 'hyped' || emotion === 'proud' ? (
                <G>
                  <Path
                    d={`M${torsoX} 38 L${torsoX - 9} 26 L${torsoX - 6} 18`}
                    stroke={skin}
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <Path
                    d={`M${torsoX + shoulderW} 38 L${torsoX + shoulderW + 9} 26 L${torsoX + shoulderW + 6} 18`}
                    stroke={skin}
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <Circle cx={torsoX - 6} cy={17} r={3.5} fill={accent} />
                  <Circle cx={torsoX + shoulderW + 6} cy={17} r={3.5} fill={accent} />
                </G>
              ) : emotion === 'roasting' ? (
                <G>
                  <Path
                    d={`M${torsoX} 38 L${torsoX - 5} 48 L${torsoX + 11} 47`}
                    stroke={skin}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <Path
                    d={`M${torsoX + shoulderW} 38 L${torsoX + shoulderW + 5} 48 L${torsoX + shoulderW - 11} 47`}
                    stroke={skin}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </G>
              ) : (
                <G>
                  <Path
                    d={`M${torsoX} 38 L${torsoX - 7} 48 L${torsoX - 4} 56`}
                    stroke={skin}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <Path
                    d={`M${torsoX + shoulderW} 38 L${torsoX + shoulderW + 7} 48 L${torsoX + shoulderW + 4} 56`}
                    stroke={skin}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </G>
              )}
            </Svg>
          </Animated.View>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={s.between}>
            <Text style={s.sub}>{bro.broName}</Text>
            <Text style={[s.small, { color: meta.color }]}>
              {asking ? 'THINKING…' : isResting ? 'RESTING · ' + meta.label : meta.label}
            </Text>
          </View>
          <Text style={[s.body, { fontSize: 11 }]}>
            {persona?.label} · {tier?.label}
          </Text>
          <Text style={[s.body, { color: c.text, marginTop: 2 }]}>
            {asking
              ? `${bro.broName} is thinking…`
              : line || 'Lock in — take this set at your own pace.'}
          </Text>
        </View>
      </View>
    </View>
  )
}
