export const AVATARS = {
  avatar_1: require('../../assets/avatars/avatar_1.png'),
  avatar_2: require('../../assets/avatars/avatar_2.png'),
  avatar_3: require('../../assets/avatars/avatar_3.png'),
  avatar_4: require('../../assets/avatars/avatar_4.png'),
  avatar_5: require('../../assets/avatars/avatar_5.png'),
  avatar_6: require('../../assets/avatars/avatar_6.png'),
  avatar_7: require('../../assets/avatars/avatar_7.png'),
  avatar_8: require('../../assets/avatars/avatar_8.png'),
}

export const AVATAR_IDS =
  Object.keys(
    AVATARS
  ) as Array<
    keyof typeof AVATARS
  >