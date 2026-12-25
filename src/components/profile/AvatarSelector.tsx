import {
  View,
  Image,
  Pressable,
  StyleSheet,
} from 'react-native'

import {
  AVATARS,
  AVATAR_IDS,
} from '@/constants/avatars'

import { colors } from '@/theme/colors'

type Props = {
  selectedAvatarId: string

  onSelect: (
    avatarId: string
  ) => void
}

export function AvatarSelector({
  selectedAvatarId,
  onSelect,
}: Props) {
  return (
    <View style={styles.container}>
      {AVATAR_IDS.map(
        (avatarId) => (
          <Pressable
            key={avatarId}
            style={[
              styles.avatarWrapper,

              selectedAvatarId ===
                avatarId &&
                styles.selectedAvatar,
            ]}
            onPress={() =>
              onSelect(avatarId)
            }
          >
            <Image
              source={
                AVATARS[
                  avatarId
                ]
              }
              style={
                styles.avatar
              }
            />
          </Pressable>
        )
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',

    flexWrap: 'wrap',

    justifyContent:
      'space-between',

    marginBottom: 24,
  },

  avatarWrapper: {
    width: '22%',

    aspectRatio: 1,

    borderRadius: 999,

    borderWidth: 2,

    borderColor:
      'transparent',

    overflow: 'hidden',

    marginBottom: 16,
  },

  selectedAvatar: {
    borderColor:
      colors.primary,
  },

  avatar: {
    width: '100%',

    height: '100%',
  },
})
