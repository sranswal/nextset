const { spawn } = require('node:child_process')

const assert = require('node:assert/strict')
const { initializeApp, deleteApp } = require('firebase/app')
const {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  setLogLevel,
} = require('firebase/firestore')
const projectId = 'demo-nextset'
const apps = []
const port = 20000 + Math.floor(Math.random()*20000)
const jar = process.env.FIRESTORE_EMULATOR_JAR || 'dist/firestore-emulator.jar'
const proc = spawn(
  process.env.JAVA_HOME ? require('node:path').join(process.env.JAVA_HOME,'bin','java') : 'java',
  [
    '-jar',
    jar,
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--project_id',
    projectId,
    '--rules',
    'firebase/firestore.rules',
  ],
  { windowsHide: true },
)
function client(uid) {
  const app = initializeApp({ projectId }, uid || 'guest')
  apps.push(app)
  const db = getFirestore(app)
  connectFirestoreEmulator(
    db,
    '127.0.0.1',
    port,
    uid ? { mockUserToken: { sub: uid } } : {},
  )
  return db
}
async function run() {
  let log = ''
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(log)), 20000)
    proc.once('error', reject)
    proc.once('exit', () => {
      clearTimeout(timer)
      reject(Error(log))
    })
    for (const stream of [proc.stdout, proc.stderr])
      stream.on('data', (chunk) => {
        log += chunk
        if (log.includes('Dev App Server is now running')) {
          clearTimeout(timer)
          resolve()
        }
      })
  })
  setLogLevel('silent')
  const alice = client('alice'),
    bob = client('bob'),
    guest = client()
  const path = 'nextsetUsers/alice'
  const session = path + '/sessions/one'
  const denied = (p) => assert.rejects(p, { code: 'permission-denied' })
  const data = {
    id: 'one',
    workoutId: 'upper',
    nextWorkoutId: 'lower',
    workoutName: 'Upper',
    durationMinutes: 5,
    completedAt: new Date().toISOString(),
    sets: {
      press: [
        { weight: '20', reps: '10', completedAt: new Date().toISOString() },
      ],
    },
  }
  await setDoc(doc(alice, path), { name: 'Alice' })
  await setDoc(doc(alice, path), { weight_kg: 70 }, { merge: true })
  assert.equal((await getDoc(doc(alice, path))).data().weight_kg, 70)
  await setDoc(doc(alice, session), data)
  await setDoc(doc(alice, session), data)
  assert.equal((await getDocs(collection(alice, path + '/sessions'))).size, 1)
  await denied(setDoc(doc(alice, session), { ...data, durationMinutes: 6 }))
  await denied(deleteDoc(doc(alice, session)))
  await denied(
    setDoc(doc(alice, path + '/sessions/two'), {
      ...data,
      id: 'two',
      sets: {},
    }),
  )
  await denied(setDoc(doc(alice, 'anotherApp/test'), { name: 'x' }))
  await denied(getDocs(collection(alice, 'nextsetUsers')))
  for (const db of [bob, guest]) {
    await denied(getDoc(doc(db, path)))
    await denied(setDoc(doc(db, path), { name: 'Bob' }))
    await denied(getDocs(collection(db, path + '/sessions')))
    await denied(getDoc(doc(db, session)))
    await denied(setDoc(doc(db, session), data))
  }
  console.log(
    'Passed owner access, exact replay, invalid sessions, cross-account, guest and unrelated collection checks',
  )
}
run()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    proc.kill()
    await Promise.all(apps.map(deleteApp))
    process.exit(process.exitCode ?? 0)
  })
