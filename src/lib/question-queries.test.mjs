import assert from "node:assert/strict";
import test from "node:test";

import { prepareStudyQuestions } from "./question-queries.ts";

function question(id, group, examCode, number, topic = "topic-a") {
  return {
    id,
    question_group_id: group,
    exam_code: examCode,
    question_number: number,
    topic_ko: topic,
  };
}

const rows = [
  question("a-2", "group-a", "exam-a", 2),
  question("b-1", "group-b", "exam-b", 1, "topic-b"),
  question("a-1", "group-a", "exam-b", 1),
  question("c-1", "group-c", "exam-a", 1),
  question("a-other-1", "group-a", "exam-c", 1, "topic-b"),
];

test("mock retains duplicate groups and sorts by question number", () => {
  assert.deepEqual(
    prepareStudyQuestions(rows, { mode: "mock", scope: "all", examCode: "exam-a" })
      .map(({ id }) => id),
    ["c-1", "a-2"],
  );
});

test("SM-2 exam scope filters by exam without deduplicating", () => {
  assert.deepEqual(
    prepareStudyQuestions(rows, { mode: "sm2", scope: "exam", examCode: "exam-b" })
      .map(({ id }) => id),
    ["b-1", "a-1"],
  );
});

test("SM-2 topic scope filters before deduplicating", () => {
  assert.deepEqual(
    prepareStudyQuestions(rows, { mode: "sm2", scope: "topic", topic: "topic-a" })
      .map(({ id }) => id),
    ["c-1", "a-1"],
  );
});

test("SM-2 all scope deduplicates by group in question order", () => {
  assert.deepEqual(
    prepareStudyQuestions(rows, { mode: "sm2", scope: "all" }).map(({ id }) => id),
    ["c-1", "b-1", "a-1"],
  );
});

test("bookmarks include only saved groups and deduplicate them", () => {
  assert.deepEqual(
    prepareStudyQuestions(rows, {
      mode: "bookmarked",
      scope: "bookmarked",
      groupIds: ["group-a", "group-c"],
    }).map(({ id }) => id),
    ["c-1", "a-1"],
  );
});
