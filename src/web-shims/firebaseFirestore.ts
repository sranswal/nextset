export function getFirestore() {
  return {}
}

export function doc(_ref: unknown, ...segments: string[]) {
  return { id: segments.at(-1) || 'doc-' + Date.now(), ref: {} }
}

export function collection(_ref: unknown, name: string) {
  return { id: name }
}

export function onSnapshot(_ref: unknown, onNext: (snap: { docs: unknown[] }) => void) {
  onNext({ docs: [] })
  return () => {}
}

export async function setDoc() {}

export async function getDocs() {
  return { docs: [] }
}

export async function deleteDoc() {}
