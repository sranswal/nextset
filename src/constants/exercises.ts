import { Exercise } from '@/types/exercise'

export const EXERCISES: Record<
  string,
  Exercise
> = {

  "air_squat": {
    "id": "air_squat",
    "name": "Bodyweight squat",
    "category": "quads",
    "variations": [
      "reverse_lunge"
    ],
    "equipment": "bodyweight"
  },
  "wall_push": {
    "id": "wall_push",
    "name": "Wall push-up",
    "category": "chest",
    "variations": [
      "knee_push"
    ],
    "equipment": "bodyweight"
  },
  "knee_push": {
    "id": "knee_push",
    "name": "Knee push-up",
    "category": "chest",
    "variations": [
      "wall_push"
    ],
    "equipment": "bodyweight"
  },
  "reverse_lunge": {
    "id": "reverse_lunge",
    "name": "Reverse lunge",
    "category": "quads",
    "variations": [
      "air_squat"
    ],
    "equipment": "bodyweight"
  },
  "glute_bridge": {
    "id": "glute_bridge",
    "name": "Glute bridge",
    "category": "glutes",
    "variations": [
      "bird_dog"
    ],
    "equipment": "bodyweight"
  },
  "bird_dog": {
    "id": "bird_dog",
    "name": "Bird dog",
    "category": "core",
    "variations": [
      "dead_bug"
    ],
    "equipment": "bodyweight"
  },
  "dead_bug": {
    "id": "dead_bug",
    "name": "Dead bug",
    "category": "core",
    "variations": [
      "bird_dog"
    ],
    "equipment": "bodyweight"
  },
  "calf_lift": {
    "id": "calf_lift",
    "name": "Calf raise",
    "category": "calves",
    "variations": [
      "air_squat"
    ],
    "equipment": "bodyweight"
  }
,
  // =========================
  // CHEST
  // =========================

  bench_press: {
    id: 'bench_press',
    name: 'Bench Press',
    category: 'chest',
    equipment: 'barbell',
    variations: [
      'dumbbell_bench_press',
      'smith_machine_bench_press',
      'machine_chest_press',
    ],
  },

  dumbbell_bench_press: {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Bench Press',
    category: 'chest',
    equipment: 'dumbbell',
    variations: [
      'bench_press',
      'smith_machine_bench_press',
      'machine_chest_press',
    ],
  },

  smith_machine_bench_press: {
    id: 'smith_machine_bench_press',
    name: 'Smith Machine Bench Press',
    category: 'chest',
    equipment: 'machine',
    variations: [
      'bench_press',
      'dumbbell_bench_press',
      'machine_chest_press',
    ],
  },

  machine_chest_press: {
    id: 'machine_chest_press',
    name: 'Machine Chest Press',
    category: 'chest',
    equipment: 'machine',
    variations: [
      'bench_press',
      'dumbbell_bench_press',
      'smith_machine_bench_press',
    ],
  },

  incline_dumbbell_press: {
    id: 'incline_dumbbell_press',
    name: 'Incline Dumbbell Press',
    category: 'chest',
    equipment: 'dumbbell',
    variations: [],
  },

  cable_fly: {
    id: 'cable_fly',
    name: 'Cable Fly',
    category: 'chest',
    equipment: 'cable',
    variations: [],
  },

  // =========================
  // BACK
  // =========================

  barbell_row: {
    id: 'barbell_row',
    name: 'Barbell Row',
    category: 'back',
    equipment: 'barbell',
    variations: [
      'chest_supported_row',
      'seated_cable_row',
    ],
  },

  chest_supported_row: {
    id: 'chest_supported_row',
    name: 'Chest Supported Row',
    category: 'back',
    equipment: 'machine',
    variations: [
      'barbell_row',
      'seated_cable_row',
    ],
  },

  seated_cable_row: {
    id: 'seated_cable_row',
    name: 'Seated Cable Row',
    category: 'back',
    equipment: 'cable',
    variations: [
      'barbell_row',
      'chest_supported_row',
    ],
  },

  weighted_pull_up: {
    id: 'weighted_pull_up',
    name: 'Weighted Pull-Up',
    category: 'back',
    equipment: 'bodyweight',
    variations: [
      'lat_pulldown',
    ],
  },

  lat_pulldown: {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    category: 'back',
    equipment: 'cable',
    variations: [
      'weighted_pull_up',
    ],
  },

  // =========================
  // SHOULDERS
  // =========================

  overhead_press: {
    id: 'overhead_press',
    name: 'Overhead Press',
    category: 'shoulders',
    equipment: 'barbell',
    variations: [
      'seated_shoulder_press',
    ],
  },

  seated_shoulder_press: {
    id: 'seated_shoulder_press',
    name: 'Seated Shoulder Press',
    category: 'shoulders',
    equipment: 'machine',
    variations: [
      'overhead_press',
    ],
  },

  lateral_raise: {
    id: 'lateral_raise',
    name: 'Lateral Raise',
    category: 'shoulders',
    equipment: 'dumbbell',
    variations: [],
  },

  rear_delt_fly: {
    id: 'rear_delt_fly',
    name: 'Rear Delt Fly',
    category: 'shoulders',
    equipment: 'machine',
    variations: [],
  },

  face_pull: {
    id: 'face_pull',
    name: 'Face Pull',
    category: 'shoulders',
    equipment: 'cable',
    variations: [],
  },

  // =========================
  // BICEPS
  // =========================

  barbell_curl: {
    id: 'barbell_curl',
    name: 'Barbell Curl',
    category: 'biceps',
    equipment: 'barbell',
    variations: [
      'hammer_curl',
    ],
  },

  hammer_curl: {
    id: 'hammer_curl',
    name: 'Hammer Curl',
    category: 'biceps',
    equipment: 'dumbbell',
    variations: [
      'barbell_curl',
    ],
  },

  // =========================
  // TRICEPS
  // =========================

  tricep_pushdown: {
    id: 'tricep_pushdown',
    name: 'Tricep Pushdown',
    category: 'triceps',
    equipment: 'cable',
    variations: [
      'overhead_tricep_extension',
    ],
  },

  overhead_tricep_extension:
  {
    id:
      'overhead_tricep_extension',
    name:
      'Overhead Tricep Extension',
    category:
      'triceps',
    equipment:
      'dumbbell',
    variations: [
      'tricep_pushdown',
    ],
  },

  // =========================
  // LEGS
  // =========================

  back_squat: {
    id: 'back_squat',
    name: 'Back Squat',
    category: 'quads',
    equipment: 'barbell',
    variations: [
      'front_squat',
      'hack_squat',
    ],
  },

  front_squat: {
    id: 'front_squat',
    name: 'Front Squat',
    category: 'quads',
    equipment: 'barbell',
    variations: [
      'back_squat',
      'hack_squat',
    ],
  },

  hack_squat: {
    id: 'hack_squat',
    name: 'Hack Squat',
    category: 'quads',
    equipment: 'machine',
    variations: [
      'back_squat',
      'front_squat',
    ],
  },

  leg_press: {
    id: 'leg_press',
    name: 'Leg Press',
    category: 'quads',
    equipment: 'machine',
    variations: [],
  },

  bulgarian_split_squat: {
    id: 'bulgarian_split_squat',
    name: 'Bulgarian Split Squat',
    category: 'quads',
    equipment: 'dumbbell',
    variations: [],
  },

  walking_lunge: {
    id: 'walking_lunge',
    name: 'Walking Lunge',
    category: 'quads',
    equipment: 'dumbbell',
    variations: [],
  },

  romanian_deadlift: {
    id: 'romanian_deadlift',
    name: 'Romanian Deadlift',
    category: 'hamstrings',
    equipment: 'barbell',
    variations: [],
  },

  leg_curl: {
    id: 'leg_curl',
    name: 'Leg Curl',
    category: 'hamstrings',
    equipment: 'machine',
    variations: [],
  },

  leg_extension: {
    id: 'leg_extension',
    name: 'Leg Extension',
    category: 'quads',
    equipment: 'machine',
    variations: [],
  },

  standing_calf_raise: {
    id: 'standing_calf_raise',
    name: 'Standing Calf Raise',
    category: 'calves',
    equipment: 'machine',
    variations: [],
  },

  seated_calf_raise: {
    id: 'seated_calf_raise',
    name: 'Seated Calf Raise',
    category: 'calves',
    equipment: 'machine',
    variations: [],
  },

  // =========================
  // CORE
  // =========================

  hanging_leg_raise: {
    id: 'hanging_leg_raise',
    name: 'Hanging Leg Raise',
    category: 'core',
    equipment: 'bodyweight',
    variations: [],
  },

  cable_crunch: {
    id: 'cable_crunch',
    name: 'Cable Crunch',
    category: 'core',
    equipment: 'cable',
    variations: [],
  },

  ab_wheel_rollout: {
    id: 'ab_wheel_rollout',
    name: 'Ab Wheel Rollout',
    category: 'core',
    equipment: 'bodyweight',
    variations: [],
  },

  plank: {
    id: 'plank',
    name: 'Plank',
    category: 'core',
    equipment: 'bodyweight',
    variations: [],
  },
}
