const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const disk = new Map()
function load(file) {
  const js = ts.transpileModule(
    fs.readFileSync('src/' + file + '.ts', 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText
  const exports = {}
  const resolve = (name) =>
    name === '@/services/storage/mmkv'
      ? {
          storage: {
            set: disk.set.bind(disk),
            getString: disk.get.bind(disk),
            remove: disk.delete.bind(disk),
          },
        }
      : name.startsWith('@/')
        ? load(name.slice(2))
        : name.startsWith('./')
          ? load('constants/' + name.slice(2))
          : require(name)
  new Function('require', 'exports', js)(resolve, exports)
  return exports
}
const {
  useWorkoutStore: store,
  switchWorkoutAccount: login,
  mergeSessions,
} = load('stores/workoutStore')
const state = store.getState
login('A')
state().startWorkout('one')
state().logSet('20', '10')
assert.deepEqual(state().exerciseHistory, {})
login()
login('B')
assert.equal(state().activeSessionId, null)
state().startWorkout('empty')
state().completeWorkout()
assert.equal(state().history.length, 0)
assert.equal(state().pending.length, 0)
login('A')
assert.equal(state().activeSessionId, 'one')
state().completeWorkout()
assert.equal(state().lastCompletedWorkout.totalExercises, 1)
login('B')
assert.equal(state().pending.length, 0)
login('A')
assert.equal(state().pending.length, 1)
const session = state().pending[0]
assert.equal(mergeSessions(state(), [session]).history.length, 1)
const restored = mergeSessions(store.getInitialState(), [session, session])
assert.equal(restored.history.length, 1)
assert.equal(Object.values(restored.exerciseHistory)[0].lastWeight, '20')
assert.equal(restored.activeWorkoutId, session.nextWorkoutId)
console.log(
  'Passed account switching, offline resume, skipped sets, pending upload, duplicate replay and history restoration',
)

const { defaults, choices, rotation, plan, week } = load('constants/training')
const { EXERCISES } = load('constants/exercises')
for (const gym of [true, false])
  for (const minutes of [10, 20, 35, 60])
    for (const days of [2, 3, 4, 5])
      for (const level of ['Beginner', 'Intermediate', 'Advanced']) {
        const prefs = { ...defaults, gym, minutes, days, level }
        assert.ok(rotation(prefs).length >= 2)
        for (const w of choices(prefs)) {
          const session = plan(prefs, w.id)
          assert.ok(session.steps.length >= 2)
          for (const step of session.steps) {
            const e = EXERCISES[step.exerciseId]
            assert.ok(e, step.exerciseId)
            if (!gym) assert.equal(e.equipment, 'bodyweight')
            if (minutes === 10) assert.equal(step.sets, 1)
          }
        }
      }
const day = new Date(2026, 11, 28, 12)
const dated = [
  day,
  day,
  new Date(2026, 11, 29, 12),
  new Date(2026, 11, 27, 12),
].map((completedAt) => ({ completedAt: completedAt.toISOString() }))
assert.equal(week(dated, 0, day).filter((x) => x.done).length, 2)
login('guest', true)
store.setState({
  prefs: { ...defaults, gym: false },
  activeWorkoutId: 'full_0',
  quick: true,
})
state().startWorkout('quick')
state().logSet('', '8')
assert.equal(state().currentExerciseIndex, 1)
login()
login('guest', true)
assert.equal(state().frozen.steps.length, 2)
state().logSet('', '10')
assert.equal(state().pending.length, 0)
assert.equal(state().history.length, 1)
assert.equal(state().activeWorkoutId, 'full_1')
assert.equal(state().isWorkoutComplete, true)
login('guest')
assert.equal(state().history.length, 0)
login('voice-guest', true)
store.setState({
  prefs: { ...defaults, gym: false },
  activeWorkoutId: 'full_0',
  quick: true,
})
state().startWorkout('spoken')
state().logSet('20', '8', true)
assert.equal(state().currentExerciseIndex, 1)
assert.equal(state().isResting, true)
assert.equal(state().restTimeRemaining, 45)
state().stopRestTimer()
state().logSet('20', '10', true)
assert.equal(state().isWorkoutComplete, true)
assert.equal(state().isResting, false)
console.log(
  'Passed plan combinations, equipment, weekly boundaries, quick workouts, guest isolation and resume',
)
