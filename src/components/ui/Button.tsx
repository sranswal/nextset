import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native'

import { colors } from '@/theme/colors'
import { radius } from '@/theme/radius'

type Props = {
  title: string
  onPress: () => void

  variant?: 'primary' | 'secondary'
  loading?: boolean
  disabled?: boolean
}

export function Button({
  title,
  onPress,

  variant = 'primary',
  loading = false,
  disabled = false,
}: Props) {
  const isSecondary =
    variant === 'secondary'

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,

        isSecondary &&
          styles.secondaryButton,

        (disabled || loading) &&
          styles.disabledButton,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            isSecondary
              ? colors.text
              : '#000'
          }
        />
      ) : (
        <Text
          style={[
            styles.text,

            isSecondary &&
              styles.secondaryText,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,

    paddingVertical: 16,

    borderRadius: radius.md,

    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryButton: {
    backgroundColor: colors.card,

    borderWidth: 1,
    borderColor: '#334155',
  },

  disabledButton: {
    opacity: 0.6,
  },

  text: {
    fontWeight: '700',

    color: '#000',

    fontSize: 16,
  },

  secondaryText: {
    color: colors.text,
  },
})