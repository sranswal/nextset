export type ExerciseBest = {
  weight: number
  reps: number
  est1RM: number
}

export type WorkoutHistoryItem = {
  id: string

  workoutName: string

  completedAt: string

  durationMinutes: number

  note?: string

  prs?: string[]

  exerciseBests?: Record<string, ExerciseBest>
}
export type Session = WorkoutHistoryItem & {
  workoutId: string
  nextWorkoutId: string
  sets: Record<string, { weight: string; reps: string; completedAt: string }[]>
}
