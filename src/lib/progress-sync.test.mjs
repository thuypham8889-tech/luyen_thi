import assert from "node:assert/strict";
import test from "node:test";

import {
  chooseProgressWinner,
  mergeGuestProgressToUser,
  readGuestData,
} from "./progress-sync.ts";

class MemoryStorage {
  values = new Map();

  get length() {
    return this.values.size;
  }

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  key(index) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key) {
    this.values.delete(key);
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

function attachBrowserStorage(context, storage) {
  const previousStorage = globalThis.localStorage;
  const previousWindow = globalThis.window;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { dispatchEvent: () => true },
  });
  context.after(() => {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, "localStorage", { configurable: true, value: previousStorage });
    if (previousWindow === undefined) delete globalThis.window;
    else Object.defineProperty(globalThis, "window", { configurable: true, value: previousWindow });
  });
}

function sm2Record(groupId, updatedAt, repetitions) {
  return {
    question_group_id: groupId,
    repetitions,
    interval_days: 4,
    ease_factor: 2.6,
    due_at: "2026-12-12T10:00:00.000Z",
    last_rating: "easy",
    updated_at: updatedAt,
  };
}

test("newer SM-2 record wins; repetitions break timestamp ties", () => {
  const guest = { updated_at: "2026-12-08T10:00:00.000Z", repetitions: 2 };
  const olderUser = { updated_at: "2026-12-08T09:00:00.000Z", repetitions: 9 };
  const tiedUser = { updated_at: guest.updated_at, repetitions: 1 };
  const tiedStrongerUser = { updated_at: guest.updated_at, repetitions: 3 };

  assert.equal(chooseProgressWinner(guest, olderUser), guest);
  assert.equal(chooseProgressWinner(guest, tiedUser), guest);
  assert.equal(chooseProgressWinner(guest, tiedStrongerUser), tiedStrongerUser);
});

test("legacy per-certificate guest records migrate to the shared storage format", (context) => {
  const storage = new MemoryStorage();
  attachBrowserStorage(context, storage);

  storage.setItem("han-guk.bookmarks.cert-1", JSON.stringify(["group-1"]));
  storage.setItem("han-guk.sm2.cert-1", JSON.stringify({
    "group-1": {
      repetitions: 1,
      interval_days: 4,
      ease_factor: 2.6,
      due_at: "2026-12-12T10:00:00.000Z",
      last_rating: "easy",
    },
  }));
  storage.setItem("han-guk.exam-attempts.cert-1", JSON.stringify([{
    exam_code: "exam-1",
    total_questions: 1,
    correct_count: 1,
    duration_seconds: 45,
    answers_json: { question1: 1 },
    submitted_at: "2026-12-08T10:00:00.000Z",
  }]));

  const guestData = readGuestData();

  assert.equal(storage.getItem("kcert_guest_key")?.length, 36);
  assert.equal(guestData.bookmarks[0].certificate_id, "cert-1");
  assert.equal(guestData.sm2Progress[0].question_group_id, "group-1");
  assert.equal(guestData.sm2Progress[0].updated_at, "2026-12-08T10:00:00.000Z");
  assert.match(guestData.examAttempts[0].id, /^[0-9a-f-]{36}$/i);
  assert.equal(
    JSON.parse(storage.getItem("kcert_guest_exam_attempts"))[0].id,
    guestData.examAttempts[0].id,
  );
});

test("merge upserts only winning SM-2 data and clears guest storage after full success", async (context) => {
  const storage = new MemoryStorage();
  attachBrowserStorage(context, storage);
  const timestamp = "2026-12-08T10:00:00.000Z";
  storage.setItem("kcert_guest_key", "guest-key");
  storage.setItem("kcert_guest_sm2_progress", JSON.stringify([
    sm2Record("newer", timestamp, 1),
    sm2Record("older", "2026-12-08T09:00:00.000Z", 9),
    sm2Record("tie", timestamp, 3),
  ]));
  storage.setItem("kcert_guest_bookmarks", JSON.stringify([{
    certificate_id: "cert-1",
    question_group_id: "group-1",
    created_at: timestamp,
  }]));
  storage.setItem("kcert_guest_exam_attempts", JSON.stringify([{
    id: "00000000-0000-4000-8000-000000000001",
    certificate_id: "cert-1",
    exam_code: "exam-1",
    total_questions: 1,
    correct_count: 1,
    duration_seconds: 30,
    answers_json: { q1: 1 },
    submitted_at: timestamp,
  }]));

  const calls = [];
  const remoteProgress = [
    { question_group_id: "newer", repetitions: 8, updated_at: "2026-12-08T09:00:00.000Z" },
    { question_group_id: "older", repetitions: 1, updated_at: "2026-12-08T10:00:00.000Z" },
    { question_group_id: "tie", repetitions: 2, updated_at: timestamp },
  ];
  const supabase = {
    from(table) {
      const builder = {
        select() { return builder; },
        eq() { return builder; },
        order() { return builder; },
        range() { return Promise.resolve({ data: remoteProgress, error: null }); },
        upsert(rows, options) {
          calls.push({ table, rows, options });
          return Promise.resolve({ error: null });
        },
      };
      return builder;
    },
  };

  const summary = await mergeGuestProgressToUser("user-1", supabase);

  assert.deepEqual(summary, { sm2Progress: 2, bookmarks: 1, examAttempts: 1 });
  assert.deepEqual(
    calls.find(({ table }) => table === "user_sm2_progress").rows.map(({ question_group_id }) => question_group_id),
    ["newer", "tie"],
  );
  assert.equal(calls.find(({ table }) => table === "user_bookmarks").options.onConflict, "user_id,certificate_id,question_group_id");
  assert.equal(calls.find(({ table }) => table === "exam_attempts").rows[0].user_id, "user-1");
  assert.equal(storage.getItem("kcert_guest_key"), null);
  assert.equal(storage.getItem("kcert_guest_sm2_progress"), null);
});

test("failed upsert leaves guest data available for retry", async (context) => {
  const storage = new MemoryStorage();
  attachBrowserStorage(context, storage);
  storage.setItem("kcert_guest_key", "guest-key");
  storage.setItem("kcert_guest_sm2_progress", JSON.stringify([]));
  storage.setItem("kcert_guest_bookmarks", JSON.stringify([{
    certificate_id: "cert-1",
    question_group_id: "group-1",
    created_at: "2026-12-08T10:00:00.000Z",
  }]));
  storage.setItem("kcert_guest_exam_attempts", JSON.stringify([]));

  const supabase = {
    from() {
      const builder = {
        select() { return builder; },
        eq() { return builder; },
        order() { return builder; },
        range() { return Promise.resolve({ data: [], error: null }); },
        upsert() { return Promise.resolve({ error: { message: "network failure" } }); },
      };
      return builder;
    },
  };

  await assert.rejects(
    mergeGuestProgressToUser("user-1", supabase),
    /Không thể đồng bộ bookmark: network failure/,
  );
  assert.equal(storage.getItem("kcert_guest_key"), "guest-key");
  assert.equal(JSON.parse(storage.getItem("kcert_guest_bookmarks")).length, 1);
});
