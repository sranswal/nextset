import { Alert, Image, Switch, Text, View } from 'react-native'
import { router } from 'expo-router'
import { signOut } from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { useAuthStore } from '@/stores/authStore'
import {
  switchWorkoutAccount,
  useWorkoutStore as store,
} from '@/stores/workoutStore'
import { Page, Head, Icon, Action, Tap, c, s } from '@/components/Kit'
import { AVATARS, AVATAR_IDS } from '@/constants/avatars'
import { useCoach } from '@/components/coach'
export default function Profile() {
  const { prefs: p, isWorkoutActive, localOnly, syncMessage, pending } = store()
  const user = useAuthStore((s) => s.user)
  const { speak, silence } = useCoach()
  if (!p || !user) return null
  async function leave() {
    if (localOnly) {
      switchWorkoutAccount()
      useAuthStore.setState({ user: null })
      return
    }
    try {
      await signOut(auth)
    } catch {
      Alert.alert('Sign out failed', 'Try again when connected.')
    }
  }
  return (
    <Page tab>
      <Text style={[s.small, { color: c.primary }]}>Profile</Text>
      <View style={s.row}>
        <Image
          source={AVATARS[AVATAR_IDS.find((i) => i === p.avatar) ?? 'avatar_1']}
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: c.lilac,
          }}
        />
        <View style={{ flex: 1 }}>
          <Head style={{ fontSize: 36, lineHeight: 39 }}>{p.name}</Head>
          <Text style={s.body}>{localOnly ? 'Local guest' : user.email}</Text>
        </View>
      </View>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.sub}>My training plan</Text>
          <Icon name="options" color={c.primary} />
        </View>
        {[
          ['Goal', p.goal],
          ['Level', p.level],
          ['Schedule', p.days + ' days · ' + p.minutes + ' min'],
          ['Equipment', p.gym ? 'Full gym' : 'Bodyweight'],
          ...(p.height ? [['Height', p.height + ' cm']] : []),
          ...(p.weight ? [['Weight', p.weight + ' kg']] : []),
        ].map(([key, value]) => (
          <View key={key} style={s.between}>
            <Text style={s.body}>{key}</Text>
            <Text style={[s.body, { color: c.text, fontFamily: 'Bold' }]}>
              {value}
            </Text>
          </View>
        ))}
        <Action
          title={
            isWorkoutActive
              ? 'Finish workout to edit plan'
              : 'Edit profile & plan'
          }
          disabled={isWorkoutActive}
          secondary
          onPress={() => router.push('/edit-profile')}
        />
      </View>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.sub}>Spoken coaching</Text>
          <Switch
            accessibilityLabel="Spoken coaching"
            value={p.voice}
            trackColor={{ true: c.primary }}
            onValueChange={(voice) => {
              store.setState({ prefs: { ...p, voice } })
              if (voice) speak('start', true)
              else silence()
            }}
          />
        </View>
        <Text style={s.body}>
          English · Voice by Sarvam. Short cues play while your workout is open.
        </Text>
      </View>
      <Text style={s.body}>
        {localOnly
          ? 'Guest history is shared on this device and stays separate from signed-in accounts.'
          : syncMessage ||
            (pending.length
              ? 'Waiting to sync ' + pending.length + ' workouts'
              : 'Workout sync enabled')}
      </Text>
      <Tap onPress={leave}>
        <Text style={[s.link, { color: c.danger, textAlign: 'center' }]}>
          {localOnly ? 'Leave guest mode' : 'Sign out'}
        </Text>
      </Tap>
    </Page>
  )
}
