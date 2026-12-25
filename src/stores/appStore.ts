import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

import { storage } from '@/services/storage/mmkv'

const zustandStorage = {
  setItem: (name: string, value: string) =>
    storage.set(name, value),

  getItem: (name: string) =>
    storage.getString(name) ?? null,

  removeItem: (name: string) =>
    storage.remove(name),
}

type AppStore = {
  count: number
  increment: () => void
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      count: 0,

      increment: () =>
        set((state) => ({
          count: state.count + 1,
        })),
    }),
    {
      name: 'nextset-storage',

      storage: createJSONStorage(
        () => zustandStorage
      ),
    }
  )
)