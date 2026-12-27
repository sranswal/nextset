export type WorkoutHistoryItem = {
  id: string

  workoutName: string

  completedAt: string

  durationMinutes: number

  note?: string
}
export type Session = WorkoutHistoryItem & {
  workoutId: string
  nextWorkoutId: string
  sets: Record<string, { weight: string; reps: string; completedAt: string }[]>
}
