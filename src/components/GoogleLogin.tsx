import { Alert, Platform } from 'react-native'
import Constants from 'expo-constants'
import {
  GoogleSignin,
  isSuccessResponse,
} from '@react-native-google-signin/google-signin'
import {
  GoogleAuthProvider,
  signInWithCredential,
} from '@react-native-firebase/auth'
import { auth } from '@/services/firebase/client'
import { Action } from './Kit'

export function GoogleLogin({
  busy,
  setBusy,
}: {
  busy: boolean
  setBusy: (value: boolean) => void
}) {
  const webClientId = Constants.expoConfig?.extra?.googleWebClientId
  if (Platform.OS !== 'android' || !webClientId) return null
  async function login() {
    if (busy) return
    setBusy(true)
    try {
      GoogleSignin.configure({ webClientId })
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
      const response = await GoogleSignin.signIn()
      if (!isSuccessResponse(response)) return
      const token = response.data.idToken
      if (!token) throw Error('No Google ID token')
      await signInWithCredential(auth, GoogleAuthProvider.credential(token))
    } catch (error) {
      const code =
        typeof error === 'object' && error && 'code' in error
          ? String(error.code)
          : ''
      Alert.alert(
        'Google sign-in failed',
        code === '10'
          ? 'This build’s signing certificate is not registered. Try email sign-in.'
          : 'Try again or use email sign-in.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Action
      title="Continue with Google"
      secondary icon="logo-google"
      disabled={busy}
      onPress={login}
    />
  )
}
