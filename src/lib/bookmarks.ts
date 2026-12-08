import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  readGuestBookmarkGroupIds,
  writeGuestBookmarkGroupIds,
} from "@/lib/progress-sync";

export function readGuestBookmarks(certificateId: string): string[] {
  return readGuestBookmarkGroupIds(certificateId);
}

export function writeGuestBookmarks(certificateId: string, ids: string[]): void {
  writeGuestBookmarkGroupIds(certificateId, [...new Set(ids)]);
}

export async function getBookmarkGroupIds(
  supabase: SupabaseClient<Database>,
  certificateId: string,
  userId: string,
): Promise<string[]> {
  const groupIds: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("user_bookmarks")
      .select("question_group_id")
      .eq("certificate_id", certificateId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .order("question_group_id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`Không thể tải câu đã đánh dấu: ${error.message}`);
    groupIds.push(...(data ?? []).map((bookmark) => bookmark.question_group_id));
    if (!data || data.length < 1000) break;
  }
  return groupIds;
}
