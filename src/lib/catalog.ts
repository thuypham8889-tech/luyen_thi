import { notFound } from "next/navigation";

import type {
  CertificateRow,
  TopicRow,
} from "@/lib/database.types";
import { createSupabaseServerClient } from "@/lib/supabase";

export type ExamSummary = { code: string; questionCount: number };
export type TopicSummary = TopicRow & { questionCount: number };
export type CertificateSummary = CertificateRow & {
  questionCount: number;
  examCount: number;
};
export type CertificateOverview = {
  certificate: CertificateRow;
  exams: ExamSummary[];
  topics: TopicSummary[];
  questionCount: number;
  uniqueQuestionCount: number;
};

function throwOnError(error: { message: string } | null): void {
  if (error) throw new Error(`Không thể tải dữ liệu từ Supabase: ${error.message}`);
}

export async function getActiveCertificates(): Promise<CertificateSummary[]> {
  const supabase = createSupabaseServerClient();
  const { data: certificates, error: certificatesError } = await supabase
    .from("certificates")
    .select("*")
    .eq("is_active", true)
    .order("name_ko");
  throwOnError(certificatesError);
  if (!certificates?.length) return [];

  const certificateIds = certificates.map((certificate) => certificate.id);
  const questionRows: { certificate_id: string; exam_code: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("questions")
      .select("certificate_id,exam_code")
      .in("certificate_id", certificateIds)
      .range(from, from + 999);
    throwOnError(error);
    questionRows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const counts = new Map<string, { questions: number; examCodes: Set<string> }>();
  for (const certificateId of certificateIds) {
    counts.set(certificateId, { questions: 0, examCodes: new Set<string>() });
  }
  for (const row of questionRows ?? []) {
    const count = counts.get(row.certificate_id);
    if (!count) continue;
    count.questions += 1;
    count.examCodes.add(row.exam_code);
  }

  return certificates.map((certificate) => {
    const count = counts.get(certificate.id);
    return {
      ...certificate,
      questionCount: count?.questions ?? 0,
      examCount: count?.examCodes.size ?? 0,
    };
  });
}

export async function getCertificateOverview(slug: string): Promise<CertificateOverview> {
  const supabase = createSupabaseServerClient();
  const { data: certificate, error: certificateError } = await supabase
    .from("certificates")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  throwOnError(certificateError);
  if (!certificate) notFound();

  const [questionRows, topicResult] = await Promise.all([
    (async () => {
      const rows: {
        exam_code: string;
        topic_ko: string;
        question_group_id: string;
      }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("questions")
          .select("exam_code,topic_ko,question_group_id")
          .eq("certificate_id", certificate.id)
          .order("question_number")
          .range(from, from + 999);
        throwOnError(error);
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    })(),
    supabase
      .from("topics")
      .select("*")
      .eq("certificate_id", certificate.id)
      .order("topic_ko"),
  ]);
  throwOnError(topicResult.error);

  const examCounts = new Map<string, number>();
  const topicGroups = new Map<string, Set<string>>();
  const uniqueGroups = new Set<string>();
  for (const row of questionRows) {
    examCounts.set(row.exam_code, (examCounts.get(row.exam_code) ?? 0) + 1);
    topicGroups.set(row.topic_ko, topicGroups.get(row.topic_ko) ?? new Set());
    topicGroups.get(row.topic_ko)?.add(row.question_group_id);
    uniqueGroups.add(row.question_group_id);
  }

  return {
    certificate,
    exams: [...examCounts].map(([code, questionCount]) => ({ code, questionCount })),
    topics: (topicResult.data ?? []).map((topic) => ({
      ...topic,
      questionCount: topicGroups.get(topic.topic_ko)?.size ?? 0,
    })),
    questionCount: questionRows.length,
    uniqueQuestionCount: uniqueGroups.size,
  };
}


