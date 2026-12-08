import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, QuestionRow } from "@/lib/database.types";

export type StudyQueryOptions = {
  mode: "mock" | "sm2" | "bookmarked";
  scope: "all" | "exam" | "topic" | "bookmarked";
  examCode?: string;
  topic?: string;
  groupIds?: string[];
};

function uniqueByQuestionGroup(rows: QuestionRow[]): QuestionRow[] {
  const unique = new Map<string, QuestionRow>();
  for (const row of rows) {
    if (!unique.has(row.question_group_id)) unique.set(row.question_group_id, row);
  }
  return [...unique.values()];
}

export function prepareStudyQuestions(
  rows: QuestionRow[],
  options: StudyQueryOptions,
): QuestionRow[] {
  let selected = rows;

  if ((options.mode === "mock" || options.scope === "exam") && options.examCode) {
    selected = selected.filter((question) => question.exam_code === options.examCode);
  }
  if (options.mode === "sm2" && options.scope === "topic" && options.topic) {
    selected = selected.filter((question) => question.topic_ko === options.topic);
  }
  if (options.mode === "bookmarked") {
    const groups = new Set(options.groupIds ?? []);
    selected = selected.filter((question) => groups.has(question.question_group_id));
  }

  selected = [...selected].sort(
    (left, right) =>
      left.question_number - right.question_number ||
      left.exam_code.localeCompare(right.exam_code),
  );

  if (
    options.mode === "sm2" &&
    (options.scope === "all" || options.scope === "topic")
  ) {
    return uniqueByQuestionGroup(selected);
  }
  if (options.mode === "bookmarked") return uniqueByQuestionGroup(selected);
  return selected;
}

async function fetchQuestionRows(
  supabase: SupabaseClient<Database>,
  certificateId: string,
  options: StudyQueryOptions,
  groupIds?: string[],
): Promise<QuestionRow[]> {
  const rows: QuestionRow[] = [];

  for (let from = 0; ; from += 1000) {
    let query = supabase
      .from("questions")
      .select("*")
      .eq("certificate_id", certificateId)
      .order("question_number", { ascending: true })
      .order("exam_code", { ascending: true })
      .range(from, from + 999);

    if ((options.mode === "mock" || options.scope === "exam") && options.examCode) {
      query = query.eq("exam_code", options.examCode);
    } else if (options.mode === "sm2" && options.scope === "topic" && options.topic) {
      query = query.eq("topic_ko", options.topic);
    }
    if (groupIds) query = query.in("question_group_id", groupIds);

    const { data, error } = await query;
    if (error) throw new Error(`Không thể tải câu hỏi: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  return rows;
}

export async function getStudyQuestions(
  supabase: SupabaseClient<Database>,
  certificateId: string,
  options: StudyQueryOptions,
): Promise<QuestionRow[]> {
  if (
    (options.mode === "mock" || options.scope === "exam") &&
    !options.examCode
  ) {
    return [];
  }
  if (options.mode === "sm2" && options.scope === "topic" && !options.topic) {
    return [];
  }

  if (options.mode !== "bookmarked") {
    const rows = await fetchQuestionRows(supabase, certificateId, options);
    return prepareStudyQuestions(rows, options);
  }

  const groupIds = [...new Set(options.groupIds ?? [])];
  if (groupIds.length === 0) return [];

  const rows: QuestionRow[] = [];
  for (let offset = 0; offset < groupIds.length; offset += 200) {
    const batch = groupIds.slice(offset, offset + 200);
    rows.push(...await fetchQuestionRows(supabase, certificateId, options, batch));
  }
  return prepareStudyQuestions(rows, options);
}
