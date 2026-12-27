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
    <View style={[s.row, { gap: 8, alignItems: 'center' }]}>
      <Svg width={27} height={21} viewBox="0 0 34 26">
        <Path fill={c.primary} d="M0 24L10 2h8L8 24zM12 24L22 2h12L24 24z" />
      </Svg>
      <Text
        style={{
          fontFamily: 'Display',
          fontSize: 29,
          lineHeight: 29,
          includeFontPadding: false,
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
  size = 240,
  tint = c.primary,
}: {
  size?: number
  tint?: string
}) {
  return (
    <Svg width={size} height={size * 0.72} viewBox="0 0 320 230">
      <Defs>
        <LinearGradient id="dbBar" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#F3F4F6" />
          <Stop offset="45%" stopColor="#9CA3AF" />
          <Stop offset="100%" stopColor="#374151" />
        </LinearGradient>
        <LinearGradient id="dbPlate" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#3F444E" />
          <Stop offset="55%" stopColor="#1E2026" />
          <Stop offset="100%" stopColor="#111216" />
        </LinearGradient>
        <LinearGradient id="dbRim" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#6B7280" />
          <Stop offset="100%" stopColor="#1F2937" />
        </LinearGradient>
      </Defs>
      <G transform="rotate(-24 160 115)">
        {/* Chrome knurled handle */}
        <Rect x={82} y={104} width={156} height={22} rx={6} fill="url(#dbBar)" />
        {/* Knurling texture */}
        {[114, 126, 138, 150, 162, 174, 186, 198].map((kx) => (
          <Line
            key={kx}
            x1={kx}
            y1={106}
            x2={kx}
            y2={124}
            stroke="#4B5563"
            strokeWidth={1.5}
            opacity={0.45}
          />
        ))}
        {/* Left collars & plates */}
        <Rect x={72} y={96} width={12} height={38} rx={4} fill={tint} />
        <Rect x={50} y={56} width={22} height={118} rx={8} fill="url(#dbPlate)" stroke="url(#dbRim)" strokeWidth={2} />
        <Rect x={30} y={68} width={18} height={94} rx={7} fill="url(#dbPlate)" stroke="url(#dbRim)" strokeWidth={2} />
        <Rect x={16} y={98} width={14} height={34} rx={5} fill="url(#dbBar)" />
        {/* Right collars & plates */}
        <Rect x={236} y={96} width={12} height={38} rx={4} fill={tint} />
        <Rect x={248} y={56} width={22} height={118} rx={8} fill="url(#dbPlate)" stroke="url(#dbRim)" strokeWidth={2} />
        <Rect x={272} y={68} width={18} height={94} rx={7} fill="url(#dbPlate)" stroke="url(#dbRim)" strokeWidth={2} />
        <Rect x={290} y={98} width={14} height={34} rx={5} fill="url(#dbBar)" />
        {/* Subtle top highlight on outer plates */}
        <Line x1={55} y1={63} x2={55} y2={92} stroke="#9CA3AF" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
        <Line x1={253} y1={63} x2={253} y2={92} stroke="#9CA3AF" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
      </G>
    </Svg>
  )
}
