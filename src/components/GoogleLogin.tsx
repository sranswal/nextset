import { Platform } from 'react-native'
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
import { showAlert } from './AppDialog'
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
      if (code === 'SIGN_IN_CANCELLED' || code === '12501') return
      const detail =
        code === '10' || code === 'DEVELOPER_ERROR'
          ? 'This build’s signing certificate (SHA-1) is not registered in Firebase. Use email sign-in for now.'
          : code === 'auth/operation-not-allowed'
            ? 'Google sign-in is disabled in Firebase Console. Enable it or use email sign-in.'
            : code === 'auth/network-request-failed'
              ? 'Check your internet connection and try again.'
              : `Try again or use email sign-in.${code ? ` (Code: ${code})` : ''}`
      showAlert('Google sign-in failed', detail)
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
