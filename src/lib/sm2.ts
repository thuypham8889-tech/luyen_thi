export type Sm2Rating = "again" | "hard" | "easy";

export type Sm2State = {
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  due_at: string;
  last_rating: Sm2Rating | null;
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function roundEaseFactor(value: number): number {
  return Number(value.toFixed(2));
}

export function calculateNextSm2State(
  current: Pick<Sm2State, "repetitions" | "interval_days" | "ease_factor"> | null | undefined,
  rating: Sm2Rating,
  now: Date = new Date(),
): Sm2State {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError("SM-2 calculation requires a valid date.");
  }

  const previousRepetitions = current?.repetitions ?? 0;
  const previousIntervalDays = current?.interval_days ?? 0;
  const previousEaseFactor = current?.ease_factor ?? 2.5;

  if (
    !Number.isInteger(previousRepetitions) ||
    previousRepetitions < 0 ||
    !Number.isInteger(previousIntervalDays) ||
    previousIntervalDays < 0 ||
    !Number.isFinite(previousEaseFactor) ||
    previousEaseFactor < 1.3 ||
    previousEaseFactor > 3
  ) {
    throw new RangeError("SM-2 progress state is invalid.");
  }

  let repetitions = previousRepetitions;
  let intervalDays = previousIntervalDays;
  let easeFactor = previousEaseFactor;

  switch (rating) {
    case "again":
      repetitions = 0;
      intervalDays = 1;
      easeFactor = Math.max(1.3, easeFactor - 0.2);
      break;
    case "hard":
      intervalDays = repetitions === 0
        ? 1
        : repetitions === 1
          ? 3
          : Math.max(1, Math.round(intervalDays * 1.2));
      repetitions += 1;
      easeFactor = Math.max(1.3, easeFactor - 0.15);
      break;
    case "easy":
      intervalDays = repetitions === 0
        ? 4
        : repetitions === 1
          ? 6
          : Math.max(1, Math.round(intervalDays * easeFactor));
      repetitions += 1;
      easeFactor = Math.min(3, easeFactor + 0.1);
      break;
  }

  return {
    repetitions,
    interval_days: intervalDays,
    ease_factor: roundEaseFactor(easeFactor),
    due_at: new Date(now.getTime() + intervalDays * DAY_IN_MS).toISOString(),
    last_rating: rating,
  };
}
