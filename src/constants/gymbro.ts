import type { AVATARS } from '@/constants/avatars'

export type BroGender = 'male' | 'female'
export type BroPersonality = 'roast' | 'hype' | 'stoic' | 'science'
export type BroTier = 'stronger' | 'equal' | 'beginner'
export type BroEmotion = 'hyped' | 'roasting' | 'proud' | 'focused'

export type GymBroConfig = {
  broName: string
  broGender: BroGender
  broPersonality: BroPersonality
  broTier: BroTier
  broAvatar?: keyof typeof AVATARS
}

export const BRO_PERSONALITIES: {
  id: BroPersonality
  label: string
  desc: string
}[] = [
  {
    id: 'roast',
    label: 'Tough Love',
    desc: 'Roasts skipped sets & plateaus, pushes you past excuses.',
  },
  {
    id: 'hype',
    label: 'Hype Partner',
    desc: 'High energy, celebrates every rep and PR with you.',
  },
  {
    id: 'stoic',
    label: 'Stoic Mentor',
    desc: 'Calm, disciplined, laser-focused on breath and iron.',
  },
  {
    id: 'science',
    label: 'Form Nerd',
    desc: 'Cues tempo, stretch, RPE, and progressive overload.',
  },
]

export const BRO_TIERS: { id: BroTier; label: string; desc: string }[] = [
  {
    id: 'stronger',
    label: 'Stronger than me',
    desc: 'Lifts heavier, spots you, and dares you to add plates.',
  },
  {
    id: 'equal',
    label: 'Same level',
    desc: 'Goes rep-for-rep with you as an equal training partner.',
  },
  {
    id: 'beginner',
    label: 'Beginner partner',
    desc: 'Lifts lighter, learns alongside you, celebrates every win.',
  },
]

export function defaultBro(gender: BroGender = 'male'): GymBroConfig {
  return {
    broName: gender === 'female' ? 'Rhea' : 'Kabir',
    broGender: gender,
    broPersonality: 'roast',
    broTier: 'stronger',
    broAvatar: gender === 'female' ? 'avatar_5' : 'avatar_1',
  }
}

export function resolveBro(bro?: Partial<GymBroConfig>): GymBroConfig {
  const gender: BroGender = bro?.broGender === 'female' ? 'female' : 'male'
  const base = defaultBro(gender)
  return {
    broName: bro?.broName?.trim() || base.broName,
    broGender: gender,
    broPersonality: bro?.broPersonality ?? base.broPersonality,
    broTier: bro?.broTier ?? base.broTier,
    broAvatar: bro?.broAvatar ?? base.broAvatar,
  }
}
