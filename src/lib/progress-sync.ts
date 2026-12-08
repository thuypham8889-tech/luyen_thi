import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { Sm2Rating, Sm2State } from "@/lib/sm2";

export type GuestSm2Progress = Sm2State & {
  question_group_id: string;
  updated_at: string;
};

export type GuestBookmark = {
  certificate_id: string;
  question_group_id: string;
  created_at: string;
};

export type GuestExamAttempt = {
  id: string;
  certificate_id: string;
  exam_code: string;
  total_questions: number;
  correct_count: number;
  duration_seconds: number;
  answers_json: Record<string, number>;
  submitted_at: string;
};

export type GuestProgressData = {
  sm2Progress: GuestSm2Progress[];
  bookmarks: GuestBookmark[];
  examAttempts: GuestExamAttempt[];
};

export type ProgressMergeSummary = {
  sm2Progress: number;
  bookmarks: number;
  examAttempts: number;
};

export const GUEST_BOOKMARKS_STORAGE_KEY = "kcert_guest_bookmarks";
export const GUEST_DATA_CHANGE_EVENT = "kcert:guest-data-change";

const GUEST_KEY_STORAGE_KEY = "kcert_guest_key";
const GUEST_PROGRESS_STORAGE_KEY = "kcert_guest_sm2_progress";
const GUEST_ATTEMPTS_STORAGE_KEY = "kcert_guest_exam_attempts";
const LEGACY_PROGRESS_PREFIX = "han-guk.sm2.";
const LEGACY_BOOKMARKS_PREFIX = "han-guk.bookmarks.";
const LEGACY_ATTEMPTS_PREFIX = "han-guk.exam-attempts.";
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createUuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function notifyGuestDataChange(): void {
  window.dispatchEvent(new Event(GUEST_DATA_CHANGE_EVENT));
}

export function getOrCreateGuestKey(): string {
  const existing = localStorage.getItem(GUEST_KEY_STORAGE_KEY);
  if (existing?.trim()) return existing;

  const guestKey = createUuid();
  localStorage.setItem(GUEST_KEY_STORAGE_KEY, guestKey);
  return guestKey;
}

function parseStorageValue(key: string): unknown {
  const raw = localStorage.getItem(key);
  if (raw === null) return [];
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new Error(`Dữ liệu khách trong "${key}" không phải JSON hợp lệ.`);
  }
}

function readStorageArray<T>(
  key: string,
  isItem: (value: unknown) => value is T,
): T[] {
  const parsed = parseStorageValue(key);
  if (!Array.isArray(parsed) || !parsed.every(isItem)) {
    throw new Error(`Dữ liệu khách trong "${key}" không đúng định dạng.`);
  }
  return parsed;
}

function readLegacyEntries(prefix: string): { key: string; raw: string }[] {
  const entries: { key: string; raw: string }[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(key);
    if (raw !== null) entries.push({ key, raw });
  }
  return entries;
}

function parseLegacyValue(key: string, raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new Error(`Dữ liệu khách trong "${key}" không phải JSON hợp lệ.`);
  }
}

function isRating(value: unknown): value is Sm2Rating {
  return value === "again" || value === "hard" || value === "easy";
}

function isGuestSm2Progress(value: unknown): value is GuestSm2Progress {
  if (!isRecord(value)) return false;
  return (
    typeof value.question_group_id === "string" &&
    Number.isInteger(value.repetitions) &&
    Number(value.repetitions) >= 0 &&
    Number.isInteger(value.interval_days) &&
    Number(value.interval_days) >= 0 &&
    Number.isFinite(value.ease_factor) &&
    Number(value.ease_factor) >= 1.3 &&
    Number(value.ease_factor) <= 3 &&
    typeof value.due_at === "string" &&
    Number.isFinite(Date.parse(value.due_at)) &&
    typeof value.updated_at === "string" &&
    Number.isFinite(Date.parse(value.updated_at)) &&
    (value.last_rating === null || isRating(value.last_rating))
  );
}

function isGuestBookmark(value: unknown): value is GuestBookmark {
  return (
    isRecord(value) &&
    typeof value.certificate_id === "string" &&
    typeof value.question_group_id === "string" &&
    typeof value.created_at === "string" &&
    Number.isFinite(Date.parse(value.created_at))
  );
}

function isGuestExamAttempt(value: unknown): value is GuestExamAttempt {
  if (!isRecord(value) || !isRecord(value.answers_json)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.certificate_id === "string" &&
    typeof value.exam_code === "string" &&
    Number.isInteger(value.total_questions) &&
    Number(value.total_questions) > 0 &&
    Number.isInteger(value.correct_count) &&
    Number(value.correct_count) >= 0 &&
    Number(value.correct_count) <= Number(value.total_questions) &&
    Number.isInteger(value.duration_seconds) &&
    Number(value.duration_seconds) >= 0 &&
    Object.values(value.answers_json).every(
      (answer) => Number.isInteger(answer) && Number(answer) >= 1 && Number(answer) <= 4,
    ) &&
    typeof value.submitted_at === "string" &&
    Number.isFinite(Date.parse(value.submitted_at))
  );
}

function progressTimestamp(
  progress: Pick<GuestSm2Progress, "updated_at">,
): number {
  return Date.parse(progress.updated_at);
}

export function chooseProgressWinner<T extends Pick<
  GuestSm2Progress,
  "updated_at" | "repetitions"
>>(guestProgress: T, userProgress: T | null | undefined): T {
  if (!userProgress) return guestProgress;
  const guestTimestamp = progressTimestamp(guestProgress);
  const userTimestamp = progressTimestamp(userProgress);
  if (guestTimestamp !== userTimestamp) {
    return guestTimestamp > userTimestamp ? guestProgress : userProgress;
  }
  return guestProgress.repetitions > userProgress.repetitions
    ? guestProgress
    : userProgress;
}

function readLegacyProgress(entries: { key: string; raw: string }[]): GuestSm2Progress[] {
  const progress: GuestSm2Progress[] = [];
  for (const { key, raw } of entries) {
    const parsed = parseLegacyValue(key, raw);
    if (!isRecord(parsed)) throw new Error(`Dữ liệu tiến độ trong "${key}" không đúng định dạng.`);
    for (const [questionGroupId, value] of Object.entries(parsed)) {
      if (!isRecord(value)) throw new Error(`Tiến độ câu hỏi trong "${key}" không đúng định dạng.`);
      const { repetitions, interval_days, ease_factor, due_at, last_rating } = value;
      if (
        typeof repetitions !== "number" ||
        !Number.isInteger(repetitions) ||
        typeof interval_days !== "number" ||
        !Number.isInteger(interval_days) ||
        typeof ease_factor !== "number" ||
        !Number.isFinite(ease_factor) ||
        (typeof due_at === "string" && !Number.isFinite(Date.parse(due_at)))
      ) {
        throw new Error(`Tiến độ câu hỏi trong "${key}" không hợp lệ.`);
      }
      const dueAt = typeof due_at === "string" ? due_at : new Date(0).toISOString();
      const inferredUpdate = Date.parse(dueAt) - interval_days * DAY_IN_MS;
      const item: GuestSm2Progress = {
        question_group_id: questionGroupId,
        repetitions,
        interval_days,
        ease_factor,
        due_at: dueAt,
        last_rating: isRating(last_rating) ? last_rating : null,
        updated_at: new Date(inferredUpdate).toISOString(),
      };
      if (!isGuestSm2Progress(item)) {
        throw new Error(`Tiến độ câu hỏi trong "${key}" không hợp lệ.`);
      }
      progress.push(item);
    }
  }
  return progress;
}

function readLegacyBookmarks(entries: { key: string; raw: string }[]): GuestBookmark[] {
  const bookmarks: GuestBookmark[] = [];
  for (const { key, raw } of entries) {
    const certificateId = key.slice(LEGACY_BOOKMARKS_PREFIX.length);
    const parsed = parseLegacyValue(key, raw);
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
      throw new Error(`Danh sách bookmark trong "${key}" không đúng định dạng.`);
    }
    bookmarks.push(...parsed.map((questionGroupId) => ({
      certificate_id: certificateId,
      question_group_id: questionGroupId,
      created_at: new Date(0).toISOString(),
    })));
  }
  return bookmarks;
}

function readLegacyAttempts(entries: { key: string; raw: string }[]): GuestExamAttempt[] {
  const attempts: GuestExamAttempt[] = [];
  for (const { key, raw } of entries) {
    const certificateId = key.slice(LEGACY_ATTEMPTS_PREFIX.length);
    const parsed = parseLegacyValue(key, raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Lịch sử thi trong "${key}" không đúng định dạng.`);
    }
    for (const value of parsed) {
      if (!isRecord(value)) throw new Error(`Lịch sử thi trong "${key}" không đúng định dạng.`);
      const candidate = {
        ...value,
        id: typeof value.id === "string" ? value.id : createUuid(),
        certificate_id: certificateId,
        submitted_at: typeof value.submitted_at === "string"
          ? value.submitted_at
          : new Date().toISOString(),
      };
      if (!isGuestExamAttempt(candidate)) {
        throw new Error(`Bản ghi thi thử trong "${key}" không hợp lệ.`);
      }
      attempts.push(candidate);
    }
  }
  return attempts;
}

function deduplicateProgress(rows: GuestSm2Progress[]): GuestSm2Progress[] {
  const progressByGroup = new Map<string, GuestSm2Progress>();
  for (const row of rows) {
    const current = progressByGroup.get(row.question_group_id);
    progressByGroup.set(
      row.question_group_id,
      chooseProgressWinner(row, current),
    );
  }
  return [...progressByGroup.values()];
}

function deduplicateBookmarks(rows: GuestBookmark[]): GuestBookmark[] {
  const bookmarks = new Map<string, GuestBookmark>();
  for (const row of rows) {
    const key = `${row.certificate_id}:${row.question_group_id}`;
    if (!bookmarks.has(key)) bookmarks.set(key, row);
  }
  return [...bookmarks.values()];
}

function deduplicateAttempts(rows: GuestExamAttempt[]): GuestExamAttempt[] {
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}

function writeGuestData(data: GuestProgressData, notify = true): void {
  localStorage.setItem(GUEST_PROGRESS_STORAGE_KEY, JSON.stringify(data.sm2Progress));
  localStorage.setItem(GUEST_BOOKMARKS_STORAGE_KEY, JSON.stringify(data.bookmarks));
  localStorage.setItem(GUEST_ATTEMPTS_STORAGE_KEY, JSON.stringify(data.examAttempts));
  if (notify) notifyGuestDataChange();
}

export function readGuestData(): GuestProgressData {
  getOrCreateGuestKey();
  const progressEntries = localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY) === null
    ? readLegacyEntries(LEGACY_PROGRESS_PREFIX)
    : [];
  const bookmarkEntries = localStorage.getItem(GUEST_BOOKMARKS_STORAGE_KEY) === null
    ? readLegacyEntries(LEGACY_BOOKMARKS_PREFIX)
    : [];
  const attemptEntries = localStorage.getItem(GUEST_ATTEMPTS_STORAGE_KEY) === null
    ? readLegacyEntries(LEGACY_ATTEMPTS_PREFIX)
    : [];
  const legacyFound =
    progressEntries.length > 0 || bookmarkEntries.length > 0 || attemptEntries.length > 0;

  const sm2Progress = deduplicateProgress([
    ...readStorageArray(GUEST_PROGRESS_STORAGE_KEY, isGuestSm2Progress),
    ...readLegacyProgress(progressEntries),
  ]);
  const bookmarks = deduplicateBookmarks([
    ...readStorageArray(GUEST_BOOKMARKS_STORAGE_KEY, isGuestBookmark),
    ...readLegacyBookmarks(bookmarkEntries),
  ]);
  const examAttempts = deduplicateAttempts([
    ...readStorageArray(GUEST_ATTEMPTS_STORAGE_KEY, isGuestExamAttempt),
    ...readLegacyAttempts(attemptEntries),
  ]);
  const data = { sm2Progress, bookmarks, examAttempts };

  if (legacyFound) writeGuestData(data, false);
  return data;
}

export function readGuestProgressByGroup(): Record<string, Sm2State> {
  return Object.fromEntries(
    readGuestData().sm2Progress.map(({ question_group_id, ...state }) => [
      question_group_id,
      state,
    ]),
  );
}

export function saveGuestSm2Progress(
  progress: Omit<GuestSm2Progress, "updated_at"> & { updated_at?: string },
): void {
  const data = readGuestData();
  const nextProgress: GuestSm2Progress = {
    ...progress,
    updated_at: progress.updated_at ?? new Date().toISOString(),
  };
  if (!isGuestSm2Progress(nextProgress)) {
    throw new Error("Không thể lưu tiến độ SM-2 không hợp lệ.");
  }
  writeGuestData({
    ...data,
    sm2Progress: deduplicateProgress([
      ...data.sm2Progress.filter(
        (item) => item.question_group_id !== nextProgress.question_group_id,
      ),
      nextProgress,
    ]),
  });
}

export function readGuestBookmarkGroupIds(certificateId: string): string[] {
  return readGuestData().bookmarks
    .filter((bookmark) => bookmark.certificate_id === certificateId)
    .map((bookmark) => bookmark.question_group_id);
}

export function writeGuestBookmarkGroupIds(certificateId: string, ids: string[]): void {
  const data = readGuestData();
  const existing = new Map(
    data.bookmarks
      .filter((bookmark) => bookmark.certificate_id === certificateId)
      .map((bookmark) => [bookmark.question_group_id, bookmark]),
  );
  const bookmarks = ids.map((questionGroupId) => existing.get(questionGroupId) ?? ({
    certificate_id: certificateId,
    question_group_id: questionGroupId,
    created_at: new Date().toISOString(),
  }));
  writeGuestData({
    ...data,
    bookmarks: deduplicateBookmarks([
      ...data.bookmarks.filter((bookmark) => bookmark.certificate_id !== certificateId),
      ...bookmarks,
    ]),
  });
}

export function saveGuestExamAttempt(
  attempt: Omit<GuestExamAttempt, "id"> & { id?: string },
): void {
  const data = readGuestData();
  const nextAttempt: GuestExamAttempt = {
    ...attempt,
    id: attempt.id ?? createUuid(),
  };
  if (!isGuestExamAttempt(nextAttempt)) {
    throw new Error("Không thể lưu lịch sử thi thử không hợp lệ.");
  }
  writeGuestData({
    ...data,
    examAttempts: deduplicateAttempts([...data.examAttempts, nextAttempt]),
  });
}

function isLaterGuestProgress(
  guestProgress: GuestSm2Progress,
  userProgress: {
    updated_at: string;
    repetitions: number;
  } | undefined,
): boolean {
  if (!userProgress) return true;
  const guestTimestamp = progressTimestamp(guestProgress);
  const userTimestamp = progressTimestamp(userProgress);
  return guestTimestamp > userTimestamp ||
    (guestTimestamp === userTimestamp && guestProgress.repetitions > userProgress.repetitions);
}

async function fetchUserProgress(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const rows: {
    question_group_id: string;
    repetitions: number;
    interval_days: number;
    ease_factor: number;
    due_at: string;
    last_rating: Sm2Rating | null;
    updated_at: string;
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("user_sm2_progress")
      .select("question_group_id,repetitions,interval_days,ease_factor,due_at,last_rating,updated_at")
      .eq("user_id", userId)
      .order("question_group_id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`Không thể đọc tiến độ đã đăng nhập: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

async function upsertInBatches<T>(
  rows: T[],
  upsert: (batch: T[]) => PromiseLike<{ error: { message: string } | null }>,
  label: string,
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const { error } = await upsert(rows.slice(offset, offset + BATCH_SIZE));
    if (error) throw new Error(`Không thể đồng bộ ${label}: ${error.message}`);
  }
}

export async function mergeGuestProgressToUser(
  userId: string,
  supabase: SupabaseClient<Database>,
): Promise<ProgressMergeSummary> {
  if (!userId) throw new Error("Không tìm thấy user_id để đồng bộ dữ liệu.");

  const guestData = readGuestData();
  const userProgress = await fetchUserProgress(supabase, userId);
  const userProgressByGroup = new Map(
    userProgress.map((row) => [row.question_group_id, row]),
  );
  const progressToSync = guestData.sm2Progress
    .filter((row) => isLaterGuestProgress(row, userProgressByGroup.get(row.question_group_id)))
    .map(({ question_group_id, repetitions, interval_days, ease_factor, due_at, last_rating, updated_at }) => ({
      user_id: userId,
      guest_key: null,
      question_group_id,
      repetitions,
      interval_days,
      ease_factor,
      due_at,
      last_rating,
      updated_at,
    }));

  await upsertInBatches(
    progressToSync,
    (batch) => supabase
      .from("user_sm2_progress")
      .upsert(batch, { onConflict: "user_id,question_group_id" }),
    "tiến độ SM-2",
  );

  const bookmarkRows = guestData.bookmarks.map((bookmark) => ({
    ...bookmark,
    user_id: userId,
    guest_key: null,
  }));
  await upsertInBatches(
    bookmarkRows,
    (batch) => supabase
      .from("user_bookmarks")
      .upsert(batch, { onConflict: "user_id,certificate_id,question_group_id" }),
    "bookmark",
  );

  const attemptRows = guestData.examAttempts.map((attempt) => ({
    ...attempt,
    user_id: userId,
    guest_key: null,
  }));
  await upsertInBatches(
    attemptRows,
    (batch) => supabase
      .from("exam_attempts")
      .upsert(batch, { onConflict: "id" }),
    "lịch sử thi",
  );

  const summary = {
    sm2Progress: progressToSync.length,
    bookmarks: bookmarkRows.length,
    examAttempts: attemptRows.length,
  };
  clearGuestData();
  return summary;
}

export function clearGuestData(): void {
  const legacyKeys = [
    ...readLegacyEntries(LEGACY_PROGRESS_PREFIX).map(({ key }) => key),
    ...readLegacyEntries(LEGACY_BOOKMARKS_PREFIX).map(({ key }) => key),
    ...readLegacyEntries(LEGACY_ATTEMPTS_PREFIX).map(({ key }) => key),
  ];

  localStorage.removeItem(GUEST_PROGRESS_STORAGE_KEY);
  localStorage.removeItem(GUEST_BOOKMARKS_STORAGE_KEY);
  localStorage.removeItem(GUEST_ATTEMPTS_STORAGE_KEY);
  for (const key of legacyKeys) localStorage.removeItem(key);
  localStorage.removeItem(GUEST_KEY_STORAGE_KEY);
  notifyGuestDataChange();
}
