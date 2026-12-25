import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { colors as c } from '@/theme/colors'
import type { ReactNode, ComponentProps } from 'react'
import Svg, {
  G,
  Path,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Ellipse,
  Line,
  Text as Label,
} from 'react-native-svg'
export { c }
export type IconName = ComponentProps<typeof Ionicons>['name']
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontFamily: 'Display',
    fontSize: 48,
    lineHeight: 51,
    color: c.text,
    textTransform: 'uppercase',
    letterSpacing: -0.5,
  },
  sub: { fontFamily: 'Bold', fontSize: 18, color: c.text, letterSpacing: -0.4 },
  body: {
    fontFamily: 'Body',
    fontSize: 14,
    lineHeight: 21,
    color: c.textMuted,
  },
  small: {
    color: c.textMuted,
    fontFamily: 'Bold',
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: c.surface,
    borderRadius: 24,
    padding: 20,
    gap: 14,
    overflow: 'hidden',
  },
  input: {
    color: c.text,
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 17,
    height: 56,
    fontSize: 16,
    fontFamily: 'Body',
  },
  line: { height: 1, backgroundColor: c.border },
  link: {
    fontFamily: 'Bold',
    fontSize: 14,
    color: c.primary,
    paddingVertical: 10,
  },
})
export function Page({
  children,
  tab = false,
  footer,
}: {
  children: ReactNode
  tab?: boolean
  footer?: ReactNode
}) {
  return (
    <SafeAreaView
      edges={tab ? ['top', 'left', 'right'] : undefined}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            padding: 22,
            paddingTop: 18,
            gap: 20,
            paddingBottom: 28,
          }}
        >
          {children}
        </ScrollView>
        {footer && (
          <View
            style={{
              paddingHorizontal: 22,
              paddingBottom: 14,
              paddingTop: 8,
              gap: 8,
            }}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
export function Logo() {
  return (
    <View style={[s.row, { gap: 8 }]}>
      <Svg width={34} height={26} viewBox="0 0 34 26">
        <Path fill={c.primary} d="M0 24L10 2h8L8 24zM12 24L22 2h12L24 24z" />
      </Svg>
      <Text
        style={{
          fontFamily: 'Display',
          fontSize: 29,
          color: c.text,
          letterSpacing: 0.5,
        }}
      >
        NEXTSET
      </Text>
    </View>
  )
}
export function Head({
  children,
  style,
}: {
  children: ReactNode
  style?: TextStyle
}) {
  return <Text style={[s.title, style]}>{children}</Text>
}
export function Icon({
  name,
  color = c.text,
  size = 21,
}: {
  name: IconName
  color?: string
  size?: number
}) {
  return <Ionicons name={name} color={color} size={size} />
}
export function Tap({
  children,
  onPress,
  style,
  disabled = false,
  label,
}: {
  children: ReactNode
  onPress: () => void
  style?: ViewStyle
  disabled?: boolean
  label?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        style,
        { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 },
      ]}
    >
      {children}
    </Pressable>
  )
}
export function Round({
  name,
  onPress,
  label,
  active = false,
}: {
  name: IconName
  onPress: () => void
  label: string
  active?: boolean
}) {
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{
        backgroundColor: active ? c.primary : c.surface2,
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} color={active ? c.background : c.text} />
    </Tap>
  )
}
export function Action({
  title,
  onPress,
  disabled,
  icon,
  secondary = false,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  icon?: IconName
  secondary?: boolean
}) {
  const color = secondary ? c.text : c.background
  return (
    <Tap
      disabled={disabled}
      onPress={onPress}
      style={{
        ...s.row,
        minHeight: 56,
        padding: 12,
        justifyContent: 'center',
        borderRadius: 17,
        backgroundColor: secondary ? c.surface2 : c.primary,
      }}
    >
      <Text style={{ color, fontSize: 16, fontFamily: 'Bold' }}>{title}</Text>
      {icon && <Icon name={icon} color={color} size={20} />}
    </Tap>
  )
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      selectionColor={c.primary}
      {...props}
      style={[s.input, props.style]}
    />
  )
}
export function Bar({
  value,
  color = c.primary,
}: {
  value: number
  color?: string
}) {
  return (
    <View
      style={{
        height: 6,
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: c.border,
      }}
    >
      <View
        style={{
          height: '100%',
          backgroundColor: color,
          borderRadius: 8,
          width: (Math.min(100, Math.max(0, value * 100)) +
            '%') as `${number}%`,
        }}
      />
    </View>
  )
}
export function Plates({
  size = 260,
  tint = c.primary,
}: {
  size?: number
  tint?: string
}) {
  return (
    <Svg width={size} height={size * 0.78} viewBox="0 0 340 265">
      <Defs>
        {[
          ['edge', '#53575D', '#0B0C0D', '#3C4146', '#080909'],
          ['face', '#575B5D', '#252729', '#121314', '#3A3D42'],
          ['metal', '#76777B', '#ECEEEA', '#52565A', '#B8BABB'],
          ['lime', tint, tint, '#879B36', '#3A461B'],
        ].map(([id, ...arr]) => (
          <LinearGradient key={id} id={id} x1="0%" y1="0%" x2="30%" y2="100%">
            {arr.map((v, i) => (
              <Stop key={i} offset={i / 3} stopColor={v} />
            ))}
          </LinearGradient>
        ))}
      </Defs>
      <G transform="rotate(-30 170 132)">
        {[74, 106, 138, 170, 202, 234].map((x, i) => (
          <G key={i} transform={'translate(' + x + ' 132)'}>
            <Path
              d="M0 -101H26 A57 101 0 1 1 26 101H0Z"
              fill={i === 4 ? 'url(#lime)' : 'url(#edge)'}
              stroke="#080909"
              strokeWidth={1.4}
            />
            <Ellipse
              rx={57}
              ry={101}
              cx={26}
              fill="url(#face)"
              stroke={i === 4 ? tint : '#606368'}
              strokeWidth={2}
            />
            {i === 5 && (
              <G transform="translate(26 0) scale(.565 1)">
                <Circle r={90} fill="none" stroke="#0C0D0E" strokeWidth={7} />
                <Circle r={85} fill="none" stroke="#5D6264" strokeWidth={1.5} />
                {[0, 120, 240].map((a) => (
                  <G key={a} transform={'rotate(' + a + ')'}>
                    <Path
                      d="M-39 -53 Q0 -79 39 -53"
                      fill="none"
                      stroke="#090A0A"
                      strokeWidth={17}
                      strokeLinecap="round"
                    />
                    <Path
                      d="M-39 -44 Q0 -70 39 -44"
                      fill="none"
                      stroke="#626567"
                      strokeWidth={2}
                    />
                  </G>
                ))}
                <Circle r={41} fill="url(#edge)" stroke="#696C6D" />
                <Circle r={30} fill="url(#metal)" />
                <Circle r={22} fill="#090A0B" />
                <Label
                  y={72}
                  textAnchor="middle"
                  fontWeight="bold"
                  fill={tint}
                  fontSize={20}
                >
                  20 KG
                </Label>
              </G>
            )}
          </G>
        ))}
      </G>
    </Svg>
  )
}
