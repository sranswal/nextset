export type WorkoutProgram = {
    id: string
    name: string
    description: string
    workouts: WorkoutTemplate[]
}

export type WorkoutTemplate = {
    id: string
    name: string
    estimatedDuration: number
    steps: WorkoutStep[]
}

export type WorkoutStep =
    | WarmupStep
    | MobilityStep
    | RampUpStep
    | ExerciseStep
    | StretchStep

export type WarmupStep = {
    type: 'warmup'
    instruction: string
}

export type MobilityStep = {
    type: 'mobility'
    name: string
    reps?: number
    durationSeconds?: number
    sets?: number
}

export type RampUpStep = {
    type: 'ramp_up'
    exerciseId: string
    instruction: string
}

export type ExerciseStep = {
    type: 'exercise'
    exerciseId: string
    sets: number
    reps: string
}

export type StretchStep = {
    type: 'stretch'
    name: string
    durationSeconds: number
}