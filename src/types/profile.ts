export type Profile = {
  id: string
  name: string | null
  avatar_id: string | null
  height_cm: number | null
  weight_kg: number | null
  goal: string | null
  experience_level: string | null
  onboarding_completed: boolean
  created_at: string
  updated_at: string
  preferred_height_unit: string | null
preferred_weight_unit: string | null
}