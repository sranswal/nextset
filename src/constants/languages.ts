export type CoachLanguage = {
  code: string
  label: string
  native: string
  sample: string
}

export const COACH_LANGUAGES: CoachLanguage[] = [
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी', sample: '95 kilo, 12 reps' },
  { code: 'en-IN', label: 'English (IN)', native: 'English', sample: '95 kg, 12 reps' },
  { code: 'bn-IN', label: 'Bengali', native: 'বাংলা', sample: '95 কেজি, 12 রেপ্স' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்', sample: '95 கிலோ, 12 ரெப்ஸ்' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు', sample: '95 కిలో, 12 రెప్స్' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ', sample: '95 ಕೆಜಿ, 12 ರೆಪ್ಸ್' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം', sample: '95 കിലോ, 12 റെപ്സ്' },
  { code: 'mr-IN', label: 'Marathi', native: 'मराठी', sample: '95 किलो, 12 रेप्स' },
  { code: 'gu-IN', label: 'Gujarati', native: 'ગુજરાતી', sample: '95 કિલો, 12 રેપ્સ' },
  { code: 'pa-IN', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', sample: '95 ਕਿਲੋ, 12 ਰੈਪਸ' },
  { code: 'od-IN', label: 'Odia', native: 'ଓଡ଼ିଆ', sample: '95 କିଲୋ, 12 ରେପ୍ସ' },
]

export function getCoachLanguage(code?: string): CoachLanguage {
  return COACH_LANGUAGES.find((l) => l.code === code) ?? COACH_LANGUAGES[0]
}
