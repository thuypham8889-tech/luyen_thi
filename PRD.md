# VIBE CODING PRD — NỀN TẢNG ÔN THI LÝ THUYẾT CHỨNG CHỈ NGHỀ HÀN QUỐC (MULTI-CERTIFICATION)

> **Vai trò tài liệu:** Bản thiết kế sản phẩm và **Single Source of Truth** thống nhất giữa Product Owner/Founder, Product Management/BA/UX và AI Coding Agent. Mọi logic, trạng thái, cấu trúc dữ liệu và tiêu chí nghiệm thu dưới đây đều được định nghĩa tường minh để AI triển khai chính xác mà không tự suy diễn.

---

## 1. Tầm nhìn, Người dùng mục tiêu & Phạm vi MVP

### 1.1. Tầm nhìn & Giá trị cốt lõi
- **Mục tiêu:** Xây dựng nền tảng **Responsive Web App (Mobile-first)** kèm **PWA cơ bản** giúp người Việt tại Hàn Quốc ôn luyện và tự tin vượt qua các kỳ thi lý thuyết chứng chỉ nghề nghiệp bằng tiếng Hàn, đồng thời hỗ trợ người Hàn thông qua chế độ hiển thị tiếng Hàn.
- **Giá trị cốt lõi:**
  1. Luyện tập bằng **Spaced Repetition (SM-2 rút gọn 3 mức: `Sai` / `Khó` / `Dễ`)**.
  2. Có **bản dịch tiếng Việt** đầy đủ cho câu hỏi, 4 đáp án và phần giải thích, nhưng **mặc định chỉ hiển thị tiếng Hàn khi vào bài** để rèn phản xạ đọc đề gốc và tránh lệ thuộc bản dịch.
  3. Kiến trúc **1 web duy nhất hỗ trợ đa chứng chỉ** (`/cert/[slug]`), dễ mở rộng thêm chứng chỉ mới qua Google Sheets mà không cần sửa code lõi.

### 1.2. Phạm vi MVP vs. Out of Scope (Phase 2+)

| Hạng mục | MVP (Bắt buộc có) | Phase 2+ (Chưa làm ở MVP) |
| :--- | :--- | :--- |
| **Nền tảng & PWA** | Mobile-first Responsive Web App + PWA cơ bản (Manifest, Icon, Fullscreen, bắt buộc có mạng). | Học & ôn SM-2 hoàn toàn Offline với đồng bộ xung đột hai chiều. |
| **Đăng nhập & Guest** | Cho phép học thử ngay không cần đăng nhập (lưu tạm trình duyệt); đăng nhập **Google 1 chạm** để đồng bộ & lưu vĩnh viễn lên Supabase. | Đăng nhập **Kakao Talk 1 chạm** (sau khi có tên miền chính thức & duyệt quyền Kakao). |
| **Chế độ học** | (A) Thi thử theo mã đề; (B) Luyện tập SM-2 (theo bộ câu hỏi, theo chủ đề, tất cả đã khử trùng lặp); (C) Ôn câu đã đánh dấu. | Lưu nháp bài thi thử đang làm dở; chế độ làm bài không giới hạn/tùy biến câu hỏi. |
| **Nạp dữ liệu** | Script CLI đọc Google Sheets (bảng 16 cột), kiểm tra lỗi/chuẩn hóa, khử trùng lặp và đẩy vào Supabase. | Trang Admin Web UI có nút bấm quản lý & import trực tiếp trên trình duyệt. |

---

## 2. User Flow & Các trạng thái màn hình (UX Spec)

### 2.1. Sơ đồ màn hình & Luồng điều hướng

1. **Trang chủ (`/`) — Danh sách Chứng chỉ:**
   - Luôn hiển thị song hành tiếng Hàn và tiếng Việt cho tên chứng chỉ và các mục điều hướng chính.
   - Có nút chuyển ngôn ngữ giao diện (`uiLang`), nút vào **Cài đặt (`/settings`)**, và nút **Đăng nhập Google / Tài khoản**.
   - Chọn một chứng chỉ -> đi tới `/cert/[slug]`.

2. **Trang tổng quan Chứng chỉ (`/cert/[slug]`) — `학습하기 - Luyện thi`:**
   - Hiển thị tên chứng chỉ (Hàn – Việt), số lượng câu hỏi/mã đề, và menu điều hướng rõ ràng (bao gồm `학습하기 - Luyện thi`, Cài đặt, Trang chủ).
   - Cung cấp 3 luồng học:
     - **A. Thi thử theo mã đề:** Chọn mã đề (VD: `제과_2002.1.27`), hiển thị số câu và thời gian thi (`exam_duration_minutes`, mặc định `60` phút) -> vào `/cert/[slug]/study?mode=mock&examCode=...`.
     - **B. Luyện tập SM-2:** Chọn phạm vi (`Theo bộ câu hỏi` / `Theo chủ đề` / `Tất cả đã khử trùng lặp`), hiển thị số câu đến hạn/có sẵn -> vào `/cert/[slug]/study?mode=sm2&scope=...`.
     - **C. Câu đã đánh dấu:** Hiển thị số câu đã gắn dấu sao thuộc chứng chỉ này -> vào `/cert/[slug]/study?mode=bookmarked`.

3. **Màn hình Làm bài / Luyện tập (`/cert/[slug]/study`):**
   - **Thanh trên cùng (Mobile-first):** Nút thoát (có hộp thoại xác nhận nếu đang thi thử hoặc đang làm dở), đồng hồ đếm ngược (chỉ hiển thị ở chế độ Thi thử), bộ đếm câu (VD: `12 / 60`), nút **Đánh dấu sao (Bookmark)**, và nút chuyển ngôn ngữ câu hỏi (`한` / `한-베`).
   - **Khu vực Câu hỏi & 4 Đáp án (`1`, `2`, `3`, `4`):**
     - Mặc định vào bài hiển thị **chỉ tiếng Hàn** (`questionLang = 'ko'`).
     - Khi bật `한-베` (`questionLang = 'ko_vi'`), hiển thị thêm tiếng Việt ngay dưới câu hỏi và từng đáp án `1–4`.
     - Thứ tự đáp án **luôn giữ nguyên `1–2–3–4`** như đề gốc ở mọi chế độ.
   - **Hành vi riêng theo chế độ:**
     - **Thi thử:** Không báo đúng/sai từng câu và không hiện giải thích khi đang làm. Nộp bài thủ công hoặc tự nộp khi hết giờ -> sang Màn hình Kết quả.
     - **Luyện tập SM-2 / Ôn câu đánh dấu:** Sau khi chọn đáp án, hiển thị trạng thái đúng/sai + **Giải thích** (hiển thị tiếng Hàn nếu `한`, hiển thị Hàn – Việt nếu `한-베`) + **3 nút đánh giá SM-2: `Sai` / `Khó` / `Dễ`**.

4. **Màn hình Kết quả Thi thử:**
   - Hiển thị số câu đúng trên tổng số câu (VD: `30 / 60 câu đúng`), tỷ lệ `%`, mốc tham khảo đạt chuẩn **60%** (tương đương `36/60` câu với đề 60 câu), thời gian đã làm, và danh sách câu hỏi để rà soát kèm giải thích sau khi nộp.

5. **Màn hình Cài đặt (`/settings`):**
   - Chọn **Ngôn ngữ hệ thống (UI)** (độc lập với ngôn ngữ câu hỏi).
   - Chọn **Ngôn ngữ câu hỏi mặc định khi vào bài** (`한` hoặc `한-베`).
   - Quản lý tài khoản & nút **Đăng nhập Google 1 chạm** (kèm trạng thái đồng bộ dữ liệu Guest lên Supabase).

### 2.2. Các trạng thái màn hình bắt buộc (UX States)
- **Loading State:** Dùng skeleton loading khớp kích thước thẻ/câu hỏi; không làm giật bố cục trên mobile.
- **Empty State:**
  - *Câu đã đánh dấu trống:* Thông báo chưa có câu đánh dấu nào + nút quay lại Luyện tập hoặc Thi thử.
  - *SM-2 hết thẻ đến hạn hôm nay:* Thông báo đã hoàn thành lịch đến hạn hôm nay + nút cho phép luyện thêm các câu mới/chưa học.
- **Error State:** Thông báo ngắn gọn khi lỗi mạng/dữ liệu + nút **Thử lại (`Retry`)**.
- **Connection Lost State:** Cảnh báo rõ khi mất kết nối mạng trong phiên làm việc, giữ nguyên đáp án đang chọn trên màn hình.

---

## 3. Data Schema (Supabase PostgreSQL)

### 3.1. Ánh xạ từ Google Sheets (16 cột) & Bảng cấu hình

- **`certificates`**
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `slug`: `TEXT UNIQUE NOT NULL` (VD: `jegwa`)
  - `name_ko`: `TEXT NOT NULL` (VD: `제과기능사`)
  - `name_vi`: `TEXT NOT NULL` (VD: `Chứng chỉ Kỹ thuật viên Làm bánh`)
  - `exam_duration_minutes`: `INTEGER NOT NULL DEFAULT 60`
  - `is_active`: `BOOLEAN NOT NULL DEFAULT true`
  - `created_at`: `TIMESTAMPTZ DEFAULT now()`

- **`topics`**
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `certificate_id`: `UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE`
  - `topic_ko`: `TEXT NOT NULL` (Ánh xạ từ cột `2. Chủ đề`)
  - `topic_vi`: `TEXT` (Bản dịch tiếng Việt của chủ đề để hiển thị giao diện)
  - `UNIQUE (certificate_id, topic_ko)`

- **`question_groups`** (Nhóm câu hỏi đã khử trùng lặp trong cùng 1 chứng chỉ)
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `certificate_id`: `UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE`
  - `canonical_hash`: `TEXT NOT NULL` (Hash SHA-256 của `question_ko` đã chuẩn hóa khoảng trắng/ký tự thừa)
  - `UNIQUE (certificate_id, canonical_hash)`

- **`questions`** (Ánh xạ trực tiếp từ bảng 16 cột Google Sheets)
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `certificate_id`: `UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE`
  - `question_group_id`: `UUID NOT NULL REFERENCES question_groups(id) ON DELETE CASCADE`
  - `exam_code`: `TEXT NOT NULL` (Cột `1. Mã đề`, VD: `제과_2002.1.27`)
  - `topic_ko`: `TEXT NOT NULL` (Cột `2. Chủ đề`, VD: `제조이론`)
  - `question_number`: `INTEGER NOT NULL` (Cột `3. Câu số`)
  - `question_ko`: `TEXT NOT NULL` (Cột `4. Câu hỏi gốc tiếng Hàn`)
  - `question_vi`: `TEXT` (Cột `5. Câu hỏi tiếng Việt`)
  - `option_1_ko`: `TEXT NOT NULL` (Cột `6. Đáp án 1`)
  - `option_1_vi`: `TEXT` (Cột `7. Dịch đáp án 1`)
  - `option_2_ko`: `TEXT NOT NULL` (Cột `8. Đáp án 2`)
  - `option_2_vi`: `TEXT` (Cột `9. Dịch đáp án 2`)
  - `option_3_ko`: `TEXT NOT NULL` (Cột `10. Đáp án 3`)
  - `option_3_vi`: `TEXT` (Cột `11. Dịch đáp án 3`)
  - `option_4_ko`: `TEXT NOT NULL` (Cột `12. Đáp án 4`)
  - `option_4_vi`: `TEXT` (Cột `13. Dịch đáp án 4`)
  - `correct_option`: `SMALLINT NOT NULL CHECK (correct_option BETWEEN 1 AND 4)` (Cột `14. Đáp án đúng`)
  - `explanation_ko`: `TEXT` (Cột `15. Giải thích đáp án đúng (Tiếng Hàn)`)
  - `explanation_vi`: `TEXT` (Cột `16. Dịch giải thích (Tiếng Việt)`)

### 3.2. Bảng tiến độ, Bookmark & Lịch sử thi thử

- **`user_sm2_progress`**
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `user_id`: `UUID REFERENCES auth.users(id) ON DELETE CASCADE` (null nếu là Guest)
  - `guest_key`: `TEXT` (định danh tạm trên trình duyệt khi chưa đăng nhập)
  - `question_group_id`: `UUID NOT NULL REFERENCES question_groups(id) ON DELETE CASCADE`
  - `repetitions`: `INTEGER NOT NULL DEFAULT 0`
  - `interval_days`: `INTEGER NOT NULL DEFAULT 0`
  - `ease_factor`: `NUMERIC(4,2) NOT NULL DEFAULT 2.50`
  - `due_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `last_rating`: `TEXT CHECK (last_rating IN ('again', 'hard', 'easy'))`
  - `updated_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
  - *Ràng buộc duy nhất:* 1 bản ghi cho mỗi `(user_id, question_group_id)` khi đã đăng nhập hoặc `(guest_key, question_group_id)` khi là Guest.

- **`user_bookmarks`**
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `user_id`: `UUID REFERENCES auth.users(id) ON DELETE CASCADE`
  - `guest_key`: `TEXT`
  - `certificate_id`: `UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE`
  - `question_group_id`: `UUID NOT NULL REFERENCES question_groups(id) ON DELETE CASCADE`
  - `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`

- **`exam_attempts`**
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `user_id`: `UUID REFERENCES auth.users(id) ON DELETE CASCADE`
  - `guest_key`: `TEXT`
  - `certificate_id`: `UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE`
  - `exam_code`: `TEXT NOT NULL`
  - `total_questions`: `INTEGER NOT NULL`
  - `correct_count`: `INTEGER NOT NULL`
  - `duration_seconds`: `INTEGER NOT NULL`
  - `answers_json`: `JSONB NOT NULL` (lưu map `question_id -> selected_option`)
  - `submitted_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`

---

## 4. Business Rules chi tiết

### 4.1. Quy tắc ngôn ngữ & chuyển đổi tức thì (`한` vs `한-베`)
1. `uiLang` (ngôn ngữ giao diện hệ thống) và `questionLang` (ngôn ngữ nội dung câu hỏi/đáp án/giải thích trong màn làm bài) là hai trạng thái độc lập.
2. Khi mở một bài thi thử hoặc phiên luyện tập mới, `questionLang` mặc định là `'ko'` (chỉ hiển thị tiếng Hàn), trừ khi người dùng đã cấu hình mặc định khác trong Cài đặt.
3. Khi người dùng chuyển đổi `questionLang` giữa `'ko'` và `'ko_vi'`:
   - Cập nhật hiển thị bản dịch tiếng Việt cho câu hỏi, các đáp án `1–4` và phần giải thích (nếu đang hiển thị).
   - **Không làm mất** đáp án người dùng đã chọn.
   - **Không đổi** thứ tự đáp án `1–2–3–4`.
   - **Không đổi** đáp án đúng, trạng thái đã làm/chưa làm, vị trí câu hiện tại, hoặc đồng hồ đếm ngược của bài thi thử.

### 4.2. Quy tắc thuật toán SM-2 rút gọn 3 mức (`Sai` / `Khó` / `Dễ`)
Áp dụng cho từng `question_group_id`:
- **Trạng thái khởi tạo:** `repetitions = 0`, `interval_days = 0`, `ease_factor = 2.50`.
- **Khi đánh giá `Sai` (`again`):**
  - `repetitions = 0`
  - `interval_days = 1`
  - `ease_factor = max(1.30, ease_factor - 0.20)`
  - `due_at = now + 1 day` (nếu đang luyện theo phiên, có thể cho lặp lại trong phiên hiện tại cho đến khi trả lời đúng).
- **Khi đánh giá `Khó` (`hard`):**
  - Nếu `repetitions == 0`: `interval_days = 1`
  - Nếu `repetitions == 1`: `interval_days = 3`
  - Nếu `repetitions >= 2`: `interval_days = max(1, round(interval_days * 1.2))`
  - `repetitions = repetitions + 1`
  - `ease_factor = max(1.30, ease_factor - 0.15)`
  - `due_at = now + interval_days * 1 day`
- **Khi đánh giá `Dễ` (`easy`):**
  - Nếu `repetitions == 0`: `interval_days = 4`
  - Nếu `repetitions == 1`: `interval_days = 6`
  - Nếu `repetitions >= 2`: `interval_days = max(1, round(interval_days * ease_factor))`
  - `repetitions = repetitions + 1`
  - `ease_factor = min(3.00, ease_factor + 0.10)`
  - `due_at = now + interval_days * 1 day`

### 4.3. Quy tắc lọc, khử trùng lặp & Bookmark
- **Thi thử theo mã đề:** Lấy đủ câu hỏi của `exam_code` theo `question_number` tăng dần, giữ nguyên `1–2–3–4`, không khử trùng lặp, không hiện giải thích khi làm bài.
- **Luyện tập SM-2:**
  - *Theo bộ câu hỏi:* Lọc theo `exam_code`.
  - *Theo chủ đề:* Lọc theo `topic_ko` trước, sau đó nhóm theo `question_group_id` để khử trùng lặp trong chủ đề đó.
  - *Tất cả:* Lấy toàn bộ câu hỏi của chứng chỉ và nhóm theo `question_group_id` để loại bỏ trùng lặp.
- **Bookmark:** Gắn theo `question_group_id` trong phạm vi chứng chỉ để tránh đánh dấu trùng lặp cùng một câu hỏi xuất hiện ở nhiều đề.

### 4.4. Quy tắc đồng bộ Guest -> Supabase khi đăng nhập Google
1. Người dùng Guest học thử lưu `user_sm2_progress` và `user_bookmarks` theo `guest_key` trên trình duyệt.
2. Khi đăng nhập thành công bằng **Google 1 chạm**:
   - Gộp dữ liệu của `guest_key` sang `user_id` trên Supabase.
   - Với `user_sm2_progress`: nếu trùng `question_group_id`, ưu tiên bản ghi có `updated_at` mới hơn (hoặc `repetitions` cao hơn nếu bằng thời điểm).
   - Với `user_bookmarks`: loại bỏ trùng `question_group_id` theo `user_id`.
   - Xóa dữ liệu tạm của `guest_key` sau khi đồng bộ thành công để tránh ghi đè trùng lặp.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria — Given / When / Then)

### AC-01: Chuyển đổi ngôn ngữ câu hỏi không phá hủy trạng thái
- **Given:** Người dùng đang ở màn hình làm bài (`/cert/[slug]/study`), `questionLang` đang là `'ko'`, đã chọn đáp án `2` cho câu hiện tại, và đồng hồ thi thử đang chạy.
- **When:** Người dùng bấm nút chuyển sang chế độ `한-베` (`questionLang = 'ko_vi'`).
- **Then:** Câu hỏi và cả 4 đáp án (`1–2–3–4`) hiển thị thêm bản dịch tiếng Việt; đáp án `2` vẫn được chọn; thứ tự `1–2–3–4` không đổi; đồng hồ và trạng thái bài thi không bị reset.

### AC-02: Luồng thi thử theo mã đề & hiển thị kết quả với mốc 60%
- **Given:** Chứng chỉ có `exam_duration_minutes = 60` và một mã đề gồm `60` câu hỏi.
- **When:** Người dùng bắt đầu thi thử mã đề đó, làm bài (không thấy giải thích trong lúc làm) và nộp bài khi đạt `30` câu đúng.
- **Then:** Hệ thống ghi nhận kết quả `30 / 60 câu đúng` (`50%`), hiển thị rõ mốc tham khảo đạt chuẩn `60%` (`36 / 60 câu`), và cho phép xem lại danh sách câu hỏi cùng giải thích sau khi nộp.

### AC-03: Luyện tập SM-2 với 3 mức & khử trùng lặp
- **Given:** Người dùng mở chế độ Luyện tập SM-2 phạm vi `Tất cả` cho một chứng chỉ có câu hỏi trùng lặp giữa các mã đề.
- **When:** Hệ thống tải danh sách câu hỏi và người dùng bấm `Dễ` (`easy`) cho một câu hỏi.
- **Then:** Câu hỏi trùng lặp không xuất hiện lặp lại trong tập đã khử trùng lặp; `repetitions`, `interval_days`, `ease_factor` và `due_at` của `question_group_id` tương ứng được cập nhật đúng theo công thức `Dễ`.

### AC-04: Đồng bộ dữ liệu Guest khi đăng nhập Google
- **Given:** Người dùng chưa đăng nhập đã đánh dấu 3 câu hỏi và ôn SM-2 5 câu ở chế độ Guest.
- **When:** Người dùng bấm Đăng nhập Google 1 chạm và xác thực thành công.
- **Then:** Toàn bộ tiến độ SM-2 và danh sách câu đã đánh dấu của Guest được đồng bộ lên Supabase theo `user_id` của tài khoản Google mà không bị mất dữ liệu.

---

## 6. Hướng dẫn phân rã prompt cho AI Coding Agent

Khi đưa tài liệu này vào công cụ Vibe Coding (như Cursor, Claude Code, Bolt, Lovable...), hãy chia thành từng lượt prompt nhỏ theo thứ tự sau để tránh lỗi:
1. **Prompt 1 — Database & Seed/Import Script:** Tạo schema SQL cho Supabase (`certificates`, `topics`, `question_groups`, `questions`, `user_sm2_progress`, `user_bookmarks`, `exam_attempts`) và script CLI đọc Google Sheets 16 cột, tạo `canonical_hash` khử trùng lặp, và import an toàn.
2. **Prompt 2 — App Shell, Routing & I18n/Language State:** Dựng khung Next.js App Router + Tailwind mobile-first, cấu hình PWA manifest cơ bản, trang chủ `/`, trang chứng chỉ `/cert/[slug]`, trang cài đặt `/settings`, và tách biệt `uiLang` với `questionLang` (`'ko'` mặc định khi vào bài).
3. **Prompt 3 — Study Engine (Thi thử + SM-2 + Bookmark):** Xây dựng `/cert/[slug]/study` với chế độ Thi thử (đếm giờ, không giải thích khi làm, trang kết quả có mốc 60%), Luyện tập SM-2 3 mức (`Sai` / `Khó` / `Dễ`), khử trùng lặp theo `question_group_id`, và chế độ ôn câu đã đánh dấu.
4. **Prompt 4 — Guest Mode & Google Auth Merge:** Triển khai lưu tạm `guest_key` trên trình duyệt và luồng đồng bộ gộp dữ liệu khi đăng nhập Google 1 chạm vào Supabase, kèm các trạng thái Loading / Empty / Error / Offline.