import {
  TextInput,
  StyleSheet,
  TextInputProps,
} from 'react-native'

import { colors }
from '@/theme/colors'

import { radius }
from '@/theme/radius'

type Props =
  TextInputProps

export function Input(
  props: Props
) {
  return (
    <TextInput
      placeholderTextColor="#666"
      {...props}
      style={[
        styles.input,
        props.style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: radius.md,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
  },
})