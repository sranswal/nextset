import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native'

import { colors } from '@/theme/colors'

type Props = {
  options: string[]

  selectedValue: string

  onSelect: (
    value: string
  ) => void
}

export function ChipSelector({
  options,
  selectedValue,
  onSelect,
}: Props) {
  return (
    <View style={styles.container}>
      {options.map(
        (option) => {
          const isSelected =
            selectedValue === option

          return (
            <Pressable
              key={option}
              style={[
                styles.chip,

                isSelected &&
                  styles.selectedChip,
              ]}
              onPress={() =>
                onSelect(option)
              }
            >
              <Text
                style={[
                  styles.chipText,

                  isSelected &&
                    styles.selectedText,
                ]}
              >
                {option}
              </Text>
            </Pressable>
          )
        }
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',

    flexWrap: 'wrap',

    marginBottom: 24,
  },

  chip: {
    backgroundColor:
      colors.surface,

    borderWidth: 1,

    borderColor:
      colors.border,

    paddingHorizontal: 16,

    paddingVertical: 10,

    borderRadius: 999,

    marginRight: 10,

    marginBottom: 10,
  },

  selectedChip: {
    backgroundColor:
      colors.primary,

    borderColor:
      colors.primary,
  },

  chipText: {
    color: colors.text,

    fontSize: 14,

    fontWeight: '500',
  },

  selectedText: {
    color: '#000',

    fontWeight: '700',
  },
})
