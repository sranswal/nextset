export function createMMKV() {
  return {
    getString(key: string): string | undefined {
      try {
        const v = globalThis.localStorage?.getItem(key)
        return v === null || v === undefined ? undefined : v
      } catch {
        return undefined
      }
    },
    set(key: string, value: string | number | boolean) {
      try {
        globalThis.localStorage?.setItem(key, String(value))
      } catch {}
    },
    remove(key: string) {
      try {
        globalThis.localStorage?.removeItem(key)
      } catch {}
    },
  }
}
