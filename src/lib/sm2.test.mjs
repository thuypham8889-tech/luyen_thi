import assert from "node:assert/strict";
import test from "node:test";

import { calculateNextSm2State } from "./sm2.ts";

const now = new Date("2026-12-08T00:00:00.000Z");
const oneDay = 24 * 60 * 60 * 1000;

test("easy initializes a new card with a four-day interval", () => {
  assert.deepEqual(calculateNextSm2State(null, "easy", now), {
    repetitions: 1,
    interval_days: 4,
    ease_factor: 2.6,
    due_at: new Date(now.getTime() + 4 * oneDay).toISOString(),
    last_rating: "easy",
  });
});

test("again resets repetitions and clamps the ease factor", () => {
  const result = calculateNextSm2State({
    repetitions: 3,
    interval_days: 12,
    ease_factor: 1.4,
  }, "again", now);

  assert.equal(result.repetitions, 0);
  assert.equal(result.interval_days, 1);
  assert.equal(result.ease_factor, 1.3);
  assert.equal(result.due_at, new Date(now.getTime() + oneDay).toISOString());
});

test("hard uses the repetitions-specific interval and previous interval multiplier", () => {
  assert.equal(calculateNextSm2State({
    repetitions: 1,
    interval_days: 1,
    ease_factor: 2.5,
  }, "hard", now).interval_days, 3);

  const matureCard = calculateNextSm2State({
    repetitions: 2,
    interval_days: 3,
    ease_factor: 2.5,
  }, "hard", now);
  assert.equal(matureCard.repetitions, 3);
  assert.equal(matureCard.interval_days, 4);
  assert.equal(matureCard.ease_factor, 2.35);
});

test("easy multiplies mature intervals using the old ease factor", () => {
  const result = calculateNextSm2State({
    repetitions: 2,
    interval_days: 2,
    ease_factor: 2.5,
  }, "easy", now);

  assert.equal(result.repetitions, 3);
  assert.equal(result.interval_days, 5);
  assert.equal(result.ease_factor, 2.6);
});

test("easy caps the ease factor at 3.00", () => {
  const result = calculateNextSm2State({
    repetitions: 1,
    interval_days: 6,
    ease_factor: 2.95,
  }, "easy", now);

  assert.equal(result.ease_factor, 3);
});
