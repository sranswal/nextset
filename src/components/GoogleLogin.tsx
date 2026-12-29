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
      let idToken = response.data.idToken
      let accessToken: string | undefined
      try {
        const tokens = await GoogleSignin.getTokens()
        idToken = tokens.idToken || idToken
        accessToken = tokens.accessToken || undefined
      } catch {
        // Fall back to idToken-only below with secret forced to null (RNFB v25 sends '' otherwise)
      }
      if (!idToken) throw Error('No Google ID token')
      const cred = GoogleAuthProvider.credential(idToken, accessToken)
      if (!accessToken) {
        ;(cred as unknown as { secret: string | null }).secret = null
      }
      await signInWithCredential(auth, cred)
    } catch (error) {
      const code =
        typeof error === 'object' && error && 'code' in error
          ? String(error.code)
          : ''
      const nativeMsg =
        typeof error === 'object' && error && 'nativeErrorMessage' in error && error.nativeErrorMessage
          ? String(error.nativeErrorMessage)
          : error instanceof Error
            ? error.message
            : ''
      if (code === 'SIGN_IN_CANCELLED' || code === '12501') return
      const detail =
        code === '10' || code === 'DEVELOPER_ERROR'
          ? 'This build’s signing certificate (SHA-1) is not registered in Firebase. Use email sign-in for now.'
          : code === 'auth/operation-not-allowed'
            ? 'Google sign-in is disabled in Firebase Console. Enable it or use email sign-in.'
            : code === 'auth/network-request-failed'
              ? 'Check your internet connection and try again.'
              : `Try again or use email sign-in.${code ? ` (Code: ${code})` : ''}${nativeMsg ? `\n${nativeMsg.slice(0, 180)}` : ''}`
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
