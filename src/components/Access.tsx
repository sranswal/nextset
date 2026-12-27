import { useState } from 'react'
import { View, Text, Alert, Platform } from 'react-native'
import { router } from 'expo-router'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { useAuthStore } from '@/stores/authStore'
import { switchWorkoutAccount } from '@/stores/workoutStore'
import { GoogleLogin } from './GoogleLogin'
import { Page, Head, Logo, Action, Field, Tap, Plates, s, c } from './Kit'
export function Access({ signup = false }: { signup?: boolean }) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false)
  async function submit(reset = false) {
    if (!email.trim() || (!reset && !password))
      return Alert.alert(
        reset ? 'Enter your email first' : 'Enter your email and password',
      )
    setBusy(true)
    try {
      if (reset) {
        await sendPasswordResetEmail(auth, email.trim())
        Alert.alert(
          'Check your inbox',
          'If an account exists, you’ll get a reset link.',
        )
        return
      }
      await (
        signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword
      )(auth, email.trim(), password)
    } catch (e) {
      Alert.alert(
        'Couldn’t continue',
        signup
          ? 'Check your email and use at least six characters for your password. If you already have an account, sign in.'
          : 'Check your details and internet connection, then try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  function offline() {
    switchWorkoutAccount('guest', true)
    useAuthStore.setState({ user: { id: 'guest', email: '', guest: true } })
  }
  return (
    <Page>
      <Logo />
      <View
        style={{
          backgroundColor: c.primary,
          borderRadius: 26,
          overflow: 'hidden',
          height: 174,
          justifyContent: 'center',
          paddingLeft: 20,
        }}
      >
        <View
          style={{
            position: 'absolute',
            right: -58,
            top: -14,
            transform: [{ rotate: '-13deg' }],
          }}
        >
          <Plates size={248} />
        </View>
        <Head style={{ color: c.background, fontSize: 43, lineHeight: 43 }}>
          {signup ? 'JOIN THE\nCLUB.' : 'ONE SET\nAT A TIME.'}
        </Head>
      </View>
      <View style={{ gap: 12 }}>
        <Text style={s.sub}>
          {signup ? 'Create an account' : 'Sign in to NextSet'}
        </Text>
        <Field
          accessibilityLabel="Email"
          placeholder="Email address"
          autoComplete="email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          accessibilityLabel="Password"
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => submit()}
        />
        <Action
          title={busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          icon="arrow-forward"
          disabled={busy}
          onPress={() => submit()}
        />
        {Platform.OS === 'web' && !signup && (
          <Action
            secondary
            title={busy ? 'Signing in…' : 'Continue as Demo User (1-click)'}
            icon="flash"
            disabled={busy}
            onPress={async () => {
              setBusy(true)
              try {
                await signInWithEmailAndPassword(
                  auth,
                  'shubhamgivesdemo@gmail.com',
                  '12345678',
                )
              } catch {
                Alert.alert('Demo sign-in failed', 'Try again in a moment.')
              } finally {
                setBusy(false)
              }
            }}
          />
        )}
        {Platform.OS !== 'web' && <GoogleLogin busy={busy} setBusy={setBusy} />}
        <View style={s.between}>
          <Tap onPress={() => router.replace(signup ? '/login' : '/signup')}>
            <Text style={s.link}>
              {signup ? 'Back to sign in' : 'Create account'}
            </Text>
          </Tap>
          {!signup && (
            <Tap disabled={busy} onPress={() => submit(true)}>
              <Text style={[s.link, { color: c.textMuted }]}>
                Forgot password?
              </Text>
            </Tap>
          )}
        </View>
      </View>
      <Tap
        disabled={busy}
        style={{ alignItems: 'center', marginTop: 'auto' }}
        onPress={offline}
      >
        <Text style={[s.link, { color: c.text }]}>
          Train without an account →
        </Text>
        <Text style={[s.body, { fontSize: 12 }]}>
          Shared guest profile · saved on this device
        </Text>
      </Tap>
    </Page>
  )
}
