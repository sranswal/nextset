import { WorkoutProgram } from '@/types/program'

export const UL_PPL_5_DAY: WorkoutProgram =
{
    id: 'ul_ppl_5_day',

    name: 'UL + PPL (5 Day)',

    description: 'Upper Lower + Push Pull Legs hybrid program for strength and hypertrophy.',

    workouts: [
        // =========================================
        // UPPER STRENGTH
        // =========================================

        {
            id: 'upper_strength',
            name: 'Upper Strength',
            estimatedDuration: 75,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5 min treadmill walk or rowing',
                },
                {
                    type: 'mobility',
                    name: 'Arm Circles',
                    reps: 20,
                },
                {
                    type: 'mobility',
                    name: 'Band Pull Aparts',
                    sets: 2,
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Shoulder Dislocations',
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Scapular Pushups',
                    reps: 15,
                },
                {
                    type: 'ramp_up',
                    exerciseId: 'bench_press',
                    instruction: 'Empty bar ×15, 50% ×8, 70% ×5, 85% ×2',
                },
                {
                    type: 'exercise',
                    exerciseId: 'bench_press',
                    sets: 4,
                    reps: '4-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'barbell_row',
                    sets: 4,
                    reps: '4-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'overhead_press',
                    sets: 3,
                    reps: '5-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'weighted_pull_up',
                    sets: 3,
                    reps: '5-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'incline_dumbbell_press',
                    sets: 3,
                    reps: '6-8',
                },
                {
                    type: 'exercise',
                    exerciseId: 'face_pull',
                    sets: 3,
                    reps: '12-15',
                },
                {
                    type: 'stretch',
                    name: 'Chest Doorway Stretch',
                    durationSeconds: 30,
                },
                {
                    type: 'stretch',
                    name: 'Lat Stretch',
                    durationSeconds: 30,
                },
                {
                    type: 'stretch',
                    name: 'Shoulder Stretch',
                    durationSeconds: 30,
                },
                {
                    type: 'stretch',
                    name: 'Wrist Stretch',
                    durationSeconds: 30,
                },
            ],
        },

        // =========================================
        // LOWER STRENGTH
        // =========================================

        {
            id: 'lower_strength',
            name: 'Lower Strength',
            estimatedDuration: 80,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5-7 min incline walk or cycling',
                },
                {
                    type: 'mobility',
                    name: 'Leg Swings',
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Hip Circles',
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Bodyweight Squats',
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Glute Bridges',
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Ankle Mobility Rocks',
                    reps: 15,
                },
                {
                    type: 'ramp_up',
                    exerciseId: 'back_squat',
                    instruction: 'Empty bar ×15, 50% ×8, 70% ×5, 85% ×2',
                },
                {
                    type: 'exercise',
                    exerciseId: 'back_squat',
                    sets: 4,
                    reps: '4-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'romanian_deadlift',
                    sets: 4,
                    reps: '5-6',
                },
                {
                    type: 'exercise',
                    exerciseId: 'leg_press',
                    sets: 3,
                    reps: '8',
                },
                {
                    type: 'exercise',
                    exerciseId: 'walking_lunge',
                    sets: 3,
                    reps: '10/leg',
                },
                {
                    type: 'exercise',
                    exerciseId: 'standing_calf_raise',
                    sets: 4,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'hanging_leg_raise',
                    sets: 3,
                    reps: '12',
                },
            ],
        },

        // =========================================
        // PUSH HYPERTROPHY
        // =========================================

        {
            id: 'push_hypertrophy',
            name: 'Push Hypertrophy',
            estimatedDuration: 75,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5 min treadmill',
                },
                {
                    type: 'mobility',
                    name: 'Band External Rotations',
                    sets: 2,
                    reps: 15,
                },
                {
                    type: 'mobility',
                    name: 'Shoulder Circles',
                    reps: 20,
                },
                {
                    type: 'mobility',
                    name: 'Pushups',
                    reps: 15,
                },
                {
                    type: 'exercise',
                    exerciseId: 'incline_dumbbell_press',
                    sets: 4,
                    reps: '8-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'dumbbell_bench_press',
                    sets: 3,
                    reps: '10-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'seated_shoulder_press',
                    sets: 3,
                    reps: '8-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'lateral_raise',
                    sets: 4,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'cable_fly',
                    sets: 3,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'tricep_pushdown',
                    sets: 3,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'overhead_tricep_extension',
                    sets: 2,
                    reps: '12-15',
                },
            ],
        },

        // =========================================
        // PULL HYPERTROPHY
        // =========================================

        {
            id: 'pull_hypertrophy',
            name: 'Pull Hypertrophy',
            estimatedDuration: 75,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5 min rowing machine',
                },
                {
                    type: 'exercise',
                    exerciseId: 'lat_pulldown',
                    sets: 4,
                    reps: '8-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'chest_supported_row',
                    sets: 4,
                    reps: '8-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'seated_cable_row',
                    sets: 3,
                    reps: '10-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'rear_delt_fly',
                    sets: 3,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'barbell_curl',
                    sets: 3,
                    reps: '10-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'hammer_curl',
                    sets: 3,
                    reps: '12-15',
                },
            ],
        },

        // =========================================
        // LEGS HYPERTROPHY
        // =========================================

        {
            id: 'legs_hypertrophy',
            name: 'Legs Hypertrophy',
            estimatedDuration: 80,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5-7 min cycling',
                },
                {
                    type: 'exercise',
                    exerciseId: 'front_squat',
                    sets: 4,
                    reps: '8-12',
                },
                {
                    type: 'exercise',
                    exerciseId: 'bulgarian_split_squat',
                    sets: 3,
                    reps: '10/leg',
                },
                {
                    type: 'exercise',
                    exerciseId: 'leg_curl',
                    sets: 4,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'leg_extension',
                    sets: 3,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'seated_calf_raise',
                    sets: 4,
                    reps: '15-20',
                },
                {
                    type: 'exercise',
                    exerciseId: 'cable_crunch',
                    sets: 3,
                    reps: '15',
                },
            ],
        },

        // =========================================
        // CORE + CARDIO
        // =========================================

        {
            id: 'core_cardio',
            name: 'Core + Cardio',
            estimatedDuration: 60,
            steps: [
                {
                    type: 'warmup',
                    instruction: '5 min brisk walk',
                },
                {
                    type: 'exercise',
                    exerciseId: 'hanging_leg_raise',
                    sets: 4,
                    reps: '12-15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'cable_crunch',
                    sets: 4,
                    reps: '15',
                },
                {
                    type: 'exercise',
                    exerciseId: 'plank',
                    sets: 4,
                    reps: '45-60 sec',
                },
                {
                    type: 'exercise',
                    exerciseId: 'ab_wheel_rollout',
                    sets: 3,
                    reps: '10-12',
                },
            ],
        },
    ],
}
