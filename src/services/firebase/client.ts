import { getAuth } from '@react-native-firebase/auth'
import { getFirestore, doc, collection } from '@react-native-firebase/firestore'

export const auth = getAuth()
export const db = getFirestore()
export const profileRef = (uid: string) => doc(db, 'nextsetUsers', uid)
export const sessionsRef = (uid: string) =>
  collection(profileRef(uid), 'sessions')
