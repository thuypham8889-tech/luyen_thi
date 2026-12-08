import { redirect } from "next/navigation";

import { StudySession } from "@/components/StudySession";
import { getCertificateOverview } from "@/lib/catalog";
import { getStudyQuestions } from "@/lib/question-queries";
import { createSupabaseServerClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type SearchParams = {
  mode?: string;
  scope?: string;
  examCode?: string;
  topic?: string;
};

export default async function StudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const mode = query.mode === "mock" ? "mock" : query.mode === "bookmarked" ? "bookmarked" : "sm2";
  const scope = mode === "bookmarked"
    ? "bookmarked"
    : query.scope === "exam" || query.scope === "topic"
      ? query.scope
      : "all";
  if (mode === "mock" && !query.examCode) redirect(`/cert/${encodeURIComponent(slug)}`);
  const overview = await getCertificateOverview(slug);
  const questions = mode === "bookmarked" ? [] : await getStudyQuestions(createSupabaseServerClient(), overview.certificate.id, {
    mode,
    scope,
    examCode: query.examCode,
    topic: query.topic,
  });

  return (
    <StudySession
      certificate={overview.certificate}
      questions={questions}
      mode={mode}
      scope={scope}
      examCode={query.examCode}
      topic={query.topic}
    />
  );
}
