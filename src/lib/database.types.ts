export type CertificateRow = {
  id: string;
  slug: string;
  name_ko: string;
  name_vi: string;
  exam_duration_minutes: number;
  is_active: boolean;
  created_at: string;
};

export type TopicRow = {
  id: string;
  certificate_id: string;
  topic_ko: string;
  topic_vi: string | null;
};

export type QuestionRow = {
  id: string;
  certificate_id: string;
  question_group_id: string;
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

export type QuestionSummaryRow = Pick<
  QuestionRow,
  "certificate_id" | "exam_code" | "topic_ko" | "question_number"
>;

type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      certificates: Table<CertificateRow>;
      topics: Table<TopicRow>;
      question_groups: Table<{
        id: string;
        certificate_id: string;
        canonical_hash: string;
      }>;
      questions: Table<QuestionRow>;
      user_sm2_progress: Table<{
        id: string;
        user_id: string | null;
        guest_key: string | null;
        question_group_id: string;
        repetitions: number;
        interval_days: number;
        ease_factor: number;
        due_at: string;
        last_rating: "again" | "hard" | "easy" | null;
        updated_at: string;
      }>;
      user_bookmarks: Table<{
        id: string;
        user_id: string | null;
        guest_key: string | null;
        certificate_id: string;
        question_group_id: string;
        created_at: string;
      }>;
      exam_attempts: Table<{
        id: string;
        user_id: string | null;
        guest_key: string | null;
        certificate_id: string;
        exam_code: string;
        total_questions: number;
        correct_count: number;
        duration_seconds: number;
        answers_json: Record<string, number>;
        submitted_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
