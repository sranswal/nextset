const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const compiled = ts.transpileModule(
  fs.readFileSync('src/services/voice/parseSet.ts', 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText
const exported = {}
new Function('exports', compiled)(exported)
const { parseSet } = exported

assert.deepEqual(parseSet('Bees kilo, dus reps'), { weight: '20', reps: '10' })
assert.deepEqual(parseSet('मैंने २० किलो के १० रेप्स किए'), {
  weight: '20',
  reps: '10',
})
assert.deepEqual(parseSet('8 reps at 22.5 kg'), { weight: '22.5', reps: '8' })
assert.deepEqual(parseSet('20 kg, बारह reps'), { weight: '20', reps: '12' })
for (const phrase of [
  '20 kg',
  '20 kg 10.5 reps',
  '20 pounds 10 reps',
  '20 kg 10 reps or 12',
  '20 kg not 10 reps',
  '15 kg to 20 kg 10 reps',
  '-20 kg 10 reps',
  '20 kg 0 reps',
  '20 kg और 12 reps या 10 reps',
]) {
  assert.equal(parseSet(phrase), null, phrase)
}
console.log('Hinglish, Devanagari, decimal loads and ambiguous speech passed')
