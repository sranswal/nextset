import { Image, Switch, Text, View } from 'react-native'
import { router } from 'expo-router'
import { deleteUser, signOut } from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { deleteAllUserSessions } from '@/services/workouts/workoutService'
import { useAuthStore } from '@/stores/authStore'
import {
  switchWorkoutAccount,
  useWorkoutStore as store,
} from '@/stores/workoutStore'
import { showAlert } from '@/components/AppDialog'
import { Page, Head, Icon, Action, Tap, c, s } from '@/components/Kit'
import { AVATARS, AVATAR_IDS } from '@/constants/avatars'
import { COACH_LANGUAGES, getCoachLanguage } from '@/constants/languages'
import {
  BRO_PERSONALITIES,
  BRO_TIERS,
  resolveBro,
} from '@/constants/gymbro'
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
      showAlert('Sign out failed', 'Try again when connected.')
    }
  }
  function confirmDelete() {
    if (!user || localOnly) return
    showAlert(
      'Delete account?',
      'This permanently deletes your cloud workouts and account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAllUserSessions(user.id)
              if (auth.currentUser) await deleteUser(auth.currentUser)
              switchWorkoutAccount()
              useAuthStore.setState({ user: null })
            } catch {
              showAlert(
                'Re-authentication needed',
                'Sign out and sign back in, then try deleting again.',
              )
            }
          },
        },
      ],
    )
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
          [
            'Gym Bro',
            `${resolveBro(p.bro).broName} (${resolveBro(p.bro).broGender === 'female' ? 'Female' : 'Male'} · ${BRO_PERSONALITIES.find((x) => x.id === resolveBro(p.bro).broPersonality)?.label} · ${BRO_TIERS.find((x) => x.id === resolveBro(p.bro).broTier)?.label})`,
          ],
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
          {getCoachLanguage(p.language).label} · Voice &amp; AI coach by Sarvam
          ({COACH_LANGUAGES.length} languages).
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {COACH_LANGUAGES.map((lang) => {
            const active = getCoachLanguage(p.language).code === lang.code
            return (
              <Tap
                key={lang.code}
                onPress={() =>
                  store.setState({ prefs: { ...p, language: lang.code } })
                }
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: active ? c.primary : c.background,
                  borderWidth: 1,
                  borderColor: active ? c.primary : c.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontFamily: 'Bold',
                    color: active ? c.background : c.text,
                  }}
                >
                  {lang.native}
                </Text>
              </Tap>
            )
          })}
        </View>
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
      {!localOnly && (
        <Tap onPress={confirmDelete}>
          <Text
            style={[s.link, { color: c.textMuted, textAlign: 'center' }]}
          >
            Delete account &amp; data
          </Text>
        </Tap>
      )}
    </Page>
  )
}
