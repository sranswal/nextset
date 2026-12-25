import { getDoc, setDoc } from '@react-native-firebase/firestore'
import { auth, profileRef } from '../firebase/client'
import type { Profile } from '@/types/profile'

export async function getProfile(uid: string): Promise<Profile> {
  const snapshot = await getDoc(profileRef(uid))
  return {
    name: auth.currentUser?.email?.split('@')[0] ?? 'Athlete',
    avatar_id: null,
    height_cm: null,
    weight_kg: null,
    goal: null,
    experience_level: null,
    onboarding_completed: false,
    created_at: '',
    updated_at: '',
    preferred_height_unit: null,
    preferred_weight_unit: null,
    ...snapshot.data(),
    id: uid,
  }
}
export async function updateProfile(
  uid: string,
  payload: Partial<Omit<Profile, 'id'>>,
) {
  await setDoc(
    profileRef(uid),
    {
      ...payload,
      updated_at: new Date().toISOString(),
    },
    { merge: true },
  )
}
