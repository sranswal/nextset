import { WorkoutHistoryItem }
from '@/types/workout'

export function calculateStreak(
  history: WorkoutHistoryItem[]
) {
  if (history.length === 0) {
    return 0
  }

  const dates = history
    .map((workout) =>
      new Date(
        workout.completedAt
      ).toDateString()
    )
    .filter(
      (value, index, self) =>
        self.indexOf(value) === index
    )
    .sort(
      (a, b) =>
        new Date(b).getTime() -
        new Date(a).getTime()
    )

  let streak = 0

  const today = new Date()

  for (let i = 0; i < dates.length; i++) {
    const compareDate =
      new Date(today)

    compareDate.setDate(
      today.getDate() - i
    )

    const compare =
      compareDate.toDateString()

    if (dates.includes(compare)) {
      streak++
    } else {
      break
    }
  }

  return streak
}