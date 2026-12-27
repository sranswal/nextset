const digitRanges: [number, number][] = [
  [0x0966, 0x096f], // Devanagari (hi, mr)
  [0x09e6, 0x09ef], // Bengali (bn)
  [0x0a66, 0x0a6f], // Gurmukhi (pa)
  [0x0ae6, 0x0aef], // Gujarati (gu)
  [0x0b66, 0x0b6f], // Odia (od)
  [0x0be6, 0x0bef], // Tamil (ta)
  [0x0c66, 0x0c6f], // Telugu (te)
  [0x0ce6, 0x0cef], // Kannada (kn)
  [0x0d66, 0x0d6f], // Malayalam (ml)
]

function normalizeDigits(input: string): string {
  return input.replace(/[^\u0000-\u007f]/g, (ch) => {
    const code = ch.charCodeAt(0)
    for (const [start, end] of digitRanges) {
      if (code >= start && code <= end) return String(code - start)
    }
    return ch
  })
}

const words: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  dus: 10,
  das: 10,
  gyarah: 11,
  barah: 12,
  pandrah: 15,
  bees: 20,
  pachis: 25,
  pachchis: 25,
  tees: 30,
  chalis: 40,
  pachas: 50,
  saath: 60,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  पंद्रह: 15,
  पन्द्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  चालीस: 40,
  पचास: 50,
  साठ: 60,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
}

export function parseSet(transcript: string) {
  let phrase = normalizeDigits(transcript.toLowerCase().normalize('NFC'))
  if (
    /\b(?:lb|lbs|pounds?|not|actually|instead|or)\b|पाउंड|नहीं|नही|या\s/u.test(
      phrase,
    )
  )
    return null
  phrase = phrase.replace(/[\p{L}\p{M}]+/gu, (word) =>
    Object.hasOwn(words, word) ? String(words[word]) : word,
  )
  const weight = [
    ...phrase.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(?:kg\b|kgs\b|kilos?\b|kilograms?\b|किलो(?:ग्राम)?|के\s*जी|কেজি|কিলো|கிலோ|కిలో|ಕೆಜಿ|ಕಿಲೋ|കിലോ|किलो|કિલો|ਕਿਲੋ|କିଲୋ)/gu,
    ),
  ]
  const reps = [
    ...phrase.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(?:reps?\b|repetitions?\b|रेप्स?|रिप्स?|রেপ্স?|ரெப்ஸ்|రెప్స్|ರೆಪ್ಸ್|റെപ്സ്|રેપ્સ|ਰੈਪਸ|ରେପ୍ସ)/gu,
    ),
  ]
  const numbers = phrase.match(/\d+(?:[.,]\d+)?/g) ?? []
  if (
    weight.length !== 1 ||
    reps.length !== 1 ||
    numbers.length !== 2 ||
    /-\s*\d/.test(phrase)
  )
    return null
  const kg = Number(weight[0][1].replace(',', '.'))
  const count = Number(reps[0][1])
  if (
    !Number.isFinite(kg) ||
    kg > 9999 ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 9999
  )
    return null
  return { weight: String(kg), reps: String(count) }
}
