import { createHash } from "node:crypto";

type SheetRow = string[];

type QuestionRecord = {
  exam_code: string;
  topic_ko: string;
  question_number: number;
  question_ko: string;
  question_vi: string | null;
  option_1_ko: string;
  option_1_vi: string | null;
  option_2_ko: string;
  option_2_vi: string | null;
  option_3_ko: string;
  option_3_vi: string | null;
  option_4_ko: string;
  option_4_vi: string | null;
  correct_option: number;
  explanation_ko: string | null;
  explanation_vi: string | null;
};

type ValidatedRow = {
  sheetRow: number;
  question: QuestionRecord;
  canonicalHash: string;
};

type GoogleSheetsResponse = {
  values?: unknown[][];
};

const BATCH_SIZE = 200;
const COLUMN_COUNT = 16;
const COLUMN_NAMES = [
  "exam_code",
  "topic_ko",
  "question_number",
  "question_ko",
  "question_vi",
  "option_1_ko",
  "option_1_vi",
  "option_2_ko",
  "option_2_vi",
  "option_3_ko",
  "option_3_vi",
  "option_4_ko",
  "option_4_vi",
  "correct_option",
  "explanation_ko",
  "explanation_vi",
] as const;

const HEADER_ALIASES: readonly (readonly string[])[] = [
  ["exam_code", "ma de", "ma de thi"],
  ["topic_ko", "chu de"],
  ["question_number", "cau so", "so cau"],
  ["question_ko", "cau hoi goc tieng han", "cau hoi tieng han"],
  ["question_vi", "cau hoi tieng viet"],
  ["option_1_ko", "dap an 1", "lua chon 1", "1 dap an"],
  ["option_1_vi", "dich dap an 1", "dap an 1 tieng viet"],
  ["option_2_ko", "dap an 2", "lua chon 2", "2 dap an"],
  ["option_2_vi", "dich dap an 2", "dap an 2 tieng viet"],
  ["option_3_ko", "dap an 3", "lua chon 3", "3 dap an"],
  ["option_3_vi", "dich dap an 3", "dap an 3 tieng viet"],
  ["option_4_ko", "dap an 4", "lua chon 4", "4 dap an"],
  ["option_4_vi", "dich dap an 4", "dap an 4 tieng viet"],
  ["correct_option", "dap an dung", "dap an chinh xac"],
  ["explanation_ko", "giai thich dap an dung tieng han", "giai thich tieng han"],
  ["explanation_vi", "dich giai thich tieng viet", "giai thich tieng viet"],
];

const secrets = [
  process.env.GOOGLE_SHEETS_API_KEY,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
].filter((value): value is string => Boolean(value));

function redact(value: string): string {
  return secrets.reduce((message, secret) => message.split(secret).join("[REDACTED]"), value);
}

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^\s*\d+\s*[\.\):\-]?\s*/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function cell(row: SheetRow, index: number): string {
  return (row[index] ?? "").trim();
}

function parseCsv(text: string): SheetRow[] {
  const rows: SheetRow[] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"' && value.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(value);
      value = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  if (quoted) throw new Error("CSV không hợp lệ: có ô mở dấu ngoặc kép nhưng chưa đóng.");
  if (value.length > 0 || row.length > 0) {
    row.push(value);
    rows.push(row);
  }

  if (rows[0]?.[0]?.startsWith("\uFEFF")) {
    rows[0][0] = rows[0][0].slice(1);
  }
  return rows;
}

async function fetchSheetRows(): Promise<SheetRow[]> {
  const csvUrl = process.env.SHEET_CSV_URL;

  if (csvUrl) {
    const response = await fetch(csvUrl);
    if (!response.ok) throw new Error(`Tải CSV thất bại (HTTP ${response.status}).`);
    return parseCsv(await response.text());
  }

  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!apiKey || !spreadsheetId) {
    throw new Error(
      "Thiếu nguồn dữ liệu. Cần SHEET_CSV_URL hoặc cả GOOGLE_SHEETS_API_KEY và GOOGLE_SHEET_ID.",
    );
  }

  const range = process.env.GOOGLE_SHEET_RANGE ?? "Sheet1!A:P";
  const url = new URL(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
  );
  url.searchParams.set("key", apiKey);

  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(`Không thể kết nối Google Sheets API: ${safeError(error)}`);
  }
  if (!response.ok) {
    throw new Error(`Google Sheets API trả về HTTP ${response.status}. Kiểm tra API key, quyền truy cập và range.`);
  }

  const body = (await response.json()) as GoogleSheetsResponse;
  if (!Array.isArray(body.values)) {
    throw new Error("Google Sheets API không trả về dữ liệu trong range đã chọn.");
  }
  return body.values.map((row) => row.map((value) => String(value ?? "")));
}

function safeError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return redact(message);
}

function validateHeader(row: SheetRow): string[] {
  const mismatches: string[] = [];
  for (let index = 0; index < COLUMN_COUNT; index += 1) {
    const actual = normalizeHeader(row[index] ?? "");
    const accepted = HEADER_ALIASES[index].map(normalizeHeader);
    if (!accepted.includes(actual)) {
      mismatches.push(
        `cột ${index + 1}: cần "${COLUMN_NAMES[index]}" hoặc tên tương ứng, nhận được "${row[index] ?? ""}"`,
      );
    }
  }
  return mismatches;
}

function canonicalizeQuestion(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/[\p{P}\p{S}\s]+$/gu, "")
    .trim();
}

function validateDataRow(row: SheetRow, sheetRow: number): string[] {
  const errors: string[] = [];
  const required = [
    [0, "exam_code"],
    [1, "topic_ko"],
    [3, "question_ko"],
    [5, "option_1_ko"],
    [7, "option_2_ko"],
    [9, "option_3_ko"],
    [11, "option_4_ko"],
    [13, "correct_option"],
  ] as const;

  for (const [index, name] of required) {
    if (!cell(row, index)) errors.push(`thiếu ${name}`);
  }

  const questionNumber = cell(row, 2);
  if (!/^[1-9]\d*$/.test(questionNumber)) {
    errors.push("question_number phải là số nguyên dương");
  }
  const correctOption = cell(row, 13);
  if (!/^[1-4]$/.test(correctOption)) {
    errors.push("correct_option phải là số nguyên từ 1 đến 4");
  }

  return errors.map((error) => `dòng ${sheetRow}: ${error}`);
}

function makeRecord(row: SheetRow): QuestionRecord {
  const optional = (index: number): string | null => cell(row, index) || null;
  return {
    exam_code: cell(row, 0),
    topic_ko: cell(row, 1),
    question_number: Number(cell(row, 2)),
    question_ko: cell(row, 3),
    question_vi: optional(4),
    option_1_ko: cell(row, 5),
    option_1_vi: optional(6),
    option_2_ko: cell(row, 7),
    option_2_vi: optional(8),
    option_3_ko: cell(row, 9),
    option_3_vi: optional(10),
    option_4_ko: cell(row, 11),
    option_4_vi: optional(12),
    correct_option: Number(cell(row, 13)),
    explanation_ko: optional(14),
    explanation_vi: optional(15),
  };
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function requireEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Thiếu biến môi trường ${name}.`);
  return value;
}

async function supabaseRequest<T>(
  baseUrl: string,
  serviceKey: string,
  table: string,
  rows: Record<string, unknown>[],
  onConflict: string,
): Promise<T[]> {
  const url = new URL(`/rest/v1/${table}`, baseUrl);
  url.searchParams.set("on_conflict", onConflict);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(rows),
    });
  } catch (error) {
    throw new Error(`Không thể kết nối Supabase (${table}): ${safeError(error)}`);
  }

  if (!response.ok) {
    const detail = redact(await response.text());
    throw new Error(`Supabase từ chối upsert ${table} (HTTP ${response.status}): ${detail}`);
  }

  const result = (await response.json()) as T[];
  if (!Array.isArray(result)) {
    throw new Error(`Supabase trả về phản hồi không hợp lệ khi upsert ${table}.`);
  }
  return result;
}

async function fetchCertificateId(
  baseUrl: string,
  serviceKey: string,
  slug: string,
): Promise<string> {
  const url = new URL("/rest/v1/certificates", baseUrl);
  url.searchParams.set("select", "id");
  url.searchParams.set("slug", `eq.${slug}`);
  url.searchParams.set("limit", "1");

  const response = await fetch(url, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Không thể tìm chứng chỉ "${slug}" trong Supabase (HTTP ${response.status}).`);
  }

  const rows = (await response.json()) as { id: string }[];
  if (rows.length !== 1 || !rows[0].id) {
    throw new Error(
      `Không tìm thấy chứng chỉ slug="${slug}". Hãy tạo bản ghi certificates trước khi import.`,
    );
  }
  return rows[0].id;
}

async function importRows(rows: ValidatedRow[]): Promise<void> {
  const supabaseUrl = requireEnvironment("SUPABASE_URL");
  const serviceKey = requireEnvironment("SUPABASE_SERVICE_ROLE_KEY");
  const certificateSlug = requireEnvironment("CERTIFICATE_SLUG");
  const certificateId = await fetchCertificateId(supabaseUrl, serviceKey, certificateSlug);

  const topics = [...new Set(rows.map(({ question }) => question.topic_ko))].map((topic_ko) => ({
    certificate_id: certificateId,
    topic_ko,
  }));
  for (const batch of chunks(topics, BATCH_SIZE)) {
    await supabaseRequest(supabaseUrl, serviceKey, "topics", batch, "certificate_id,topic_ko");
  }

  const groups = new Map<string, { certificate_id: string; canonical_hash: string }>();
  for (const row of rows) {
    groups.set(row.canonicalHash, {
      certificate_id: certificateId,
      canonical_hash: row.canonicalHash,
    });
  }

  const groupIds = new Map<string, string>();
  for (const batch of chunks([...groups.values()], BATCH_SIZE)) {
    const returned = await supabaseRequest<{ id: string; canonical_hash: string }>(
      supabaseUrl,
      serviceKey,
      "question_groups",
      batch,
      "certificate_id,canonical_hash",
    );
    for (const group of returned) groupIds.set(group.canonical_hash, group.id);
  }
  if (groupIds.size !== groups.size) {
    throw new Error("Không thể ánh xạ đầy đủ question_group_id sau khi upsert question_groups.");
  }

  const questions = rows.map(({ question, canonicalHash }) => ({
    ...question,
    certificate_id: certificateId,
    question_group_id: groupIds.get(canonicalHash),
  }));
  for (const batch of chunks(questions, BATCH_SIZE)) {
    await supabaseRequest(
      supabaseUrl,
      serviceKey,
      "questions",
      batch,
      "certificate_id,exam_code,question_number",
    );
  }
}

async function main(): Promise<void> {
  const rows = await fetchSheetRows();
  if (rows.length < 2) throw new Error("Nguồn dữ liệu cần có một dòng tiêu đề và ít nhất một dòng câu hỏi.");

  const headerErrors = validateHeader(rows[0]);
  if (headerErrors.length > 0) {
    throw new Error(`Tiêu đề Google Sheets/CSV không đúng thứ tự 16 cột:\n- ${headerErrors.join("\n- ")}`);
  }

  const validRows: ValidatedRow[] = [];
  const invalidRows: string[] = [];
  let dataRowCount = 0;
  let invalidRowCount = 0;
  rows.slice(1).forEach((row, index) => {
    const sheetRow = index + 2;
    if (row.every((value) => !value.trim())) return;
    dataRowCount += 1;

    const errors = validateDataRow(row, sheetRow);
    if (errors.length > 0) {
      invalidRows.push(...errors);
      invalidRowCount += 1;
      return;
    }

    const question = makeRecord(row);
    const canonicalQuestion = canonicalizeQuestion(question.question_ko);
    if (!canonicalQuestion) {
      invalidRows.push(`dòng ${sheetRow}: question_ko rỗng sau khi chuẩn hóa`);
      invalidRowCount += 1;
      return;
    }
    validRows.push({
      sheetRow,
      question,
      canonicalHash: createHash("sha256").update(canonicalQuestion, "utf8").digest("hex"),
    });
  });

  console.log(`Đọc được ${dataRowCount} dòng dữ liệu.`);
  console.log(`Hợp lệ: ${validRows.length} · Không hợp lệ: ${invalidRowCount}`);
  if (invalidRows.length > 0) {
    console.error("Các dòng lỗi (không được import):");
    for (const error of invalidRows) console.error(`  - ${error}`);
  }

  if (process.argv.includes("--dry-run")) {
    console.log("Dry run: chưa ghi dữ liệu vào Supabase.");
  } else if (validRows.length > 0) {
    await importRows(validRows);
    console.log(
      `Import thành công ${validRows.length} câu; ${new Set(validRows.map((row) => row.canonicalHash)).size} nhóm câu đã được upsert.`,
    );
  } else {
    throw new Error("Không có dòng hợp lệ để import.");
  }

  if (invalidRows.length > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(`Import thất bại: ${safeError(error)}`);
  process.exitCode = 1;
});
