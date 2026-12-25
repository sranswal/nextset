const numerals = '०१२३४५६७८९'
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
  let phrase = transcript
    .toLowerCase()
    .normalize('NFC')
    .replace(/[०-९]/g, (digit) => String(numerals.indexOf(digit)))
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
      /(\d+(?:[.,]\d+)?)\s*(?:kg\b|kgs\b|kilos?\b|kilograms?\b|किलो(?:ग्राम)?|के\s*जी)/gu,
    ),
  ]
  const reps = [
    ...phrase.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(?:reps?\b|repetitions?\b|रेप्स?|रिप्स?)/gu,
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
