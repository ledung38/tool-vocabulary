# Hướng Dẫn Sử Dụng VocabFlow — Ứng Dụng Học Từ Vựng Tiếng Anh Tương Tác

Tài liệu này tổng hợp đầy đủ công nghệ cốt lõi, các cách nạp dữ liệu, toàn bộ tính năng và phương pháp học hiệu quả với **VocabFlow**.

---

## 1. Ứng dụng dùng công nghệ gì để đọc dữ liệu & phát âm?

### Đọc / xuất dữ liệu bảng tính (Excel, CSV, Google Sheets)

- **Thư viện `xlsx` (SheetJS v0.18.5):**
  - Đọc trực tiếp file `.xlsx`, `.xls`, `.csv` ngay trên trình duyệt mà không cần upload lên máy chủ ngoài.
  - Tự động nhận diện 10 cột chuẩn (linh hoạt theo tên cột tiếng Việt/tiếng Anh hoặc theo thứ tự 10 cột) và xuất ngược lại ra `.xlsx` / `.csv` (có sẵn UTF-8 BOM để mở bằng Excel không bị lỗi font tiếng Việt).
- **API Proxy nội bộ (`/api/sheets`):**
  - Khi bạn dán link Google Sheets, Next.js Route Handler ở `src/app/api/sheets/route.ts` sẽ tự động chuyển đổi link chia sẻ thông thường (`/edit?gid=...`) hoặc link publish (`/pub?output=csv`) sang link tải CSV và lấy dữ liệu phía server, giúp **không bao giờ bị lỗi CORS** trên trình duyệt.
- **Lưu trữ lâu dài trên trình duyệt (`IndexedDB`):**
  - Toàn bộ kho từ (hỗ trợ hàng nghìn từ) và trạng thái học mới nhất được lưu trong `IndexedDB` (`vocab-master-db`), tự động fallback sang `localStorage` nếu trình duyệt chặn IndexedDB. Tải lại trang không bị mất dữ liệu.

### Đọc phát âm tiếng Anh (Audio)

- **Web Speech API (`window.speechSynthesis`):**
  - Có sẵn hoàn toàn miễn phí trên trình duyệt (Chrome, Edge, Safari...), không cần API key hay internet tốc độ cao.
  - Tự động ưu tiên giọng đọc tiếng Anh Mỹ (**`en-US`** như Google US English / Natural / Samantha / Aria), hỗ trợ đọc cả **từ vựng** lẫn **câu ví dụ**.

---

## 2. Các cách Import (nạp) kho từ vựng

Mở mục **Dữ liệu** trên thanh điều hướng (hoặc bấm trực tiếp các nút trên màn hình chào mừng khi kho từ đang trống). Hiện có **4 cách nạp dữ liệu**:

### Cách 1: Nạp từ Google Sheets (khuyên dùng)

- Dán link Google Sheets vào ô nhập trong mục **Dữ liệu → Nạp từ Google Sheets** rồi bấm **Tải Sheet**.
- **Hỗ trợ cả 2 loại link:**
  - Link chia sẻ công khai thông thường: `https://docs.google.com/spreadsheets/d/<ID>/edit?gid=<GID>#gid=<GID>` (chỉ cần bật quyền _"Bất kỳ ai có đường liên kết đều có thể xem"_).
  - Link đã xuất bản CSV: `File → Share → Publish to web → CSV`.
- Có sẵn nút **"Dùng link sheet-3"** (và nút **"Nạp nhanh từ Google Sheet (sheet-3)"** ở màn hình trống) để nạp ngay bảng từ mặc định của bạn chỉ với 1 lần bấm.

### Cách 2: Upload file Excel (`.xlsx`, `.xls`) hoặc CSV (`.csv`)

- Vào **Dữ liệu → Chọn file** và chọn file từ máy tính.
- File nên tuân theo **10 cột chuẩn**:
  1. `Từ vựng` _(bắt buộc — dùng làm khóa chống trùng lặp)_
  2. `Level` _(A1, A2, B1, B2, C1...)_
  3. `Từ loại` _(n, v, adj, adv, phrase, structure...)_
  4. `Phát âm (US)` _(IPA)_
  5. `Tiếng âm (VN)` _(phiên âm bồi tiếng Việt)_
  6. `Nghĩa` _(nghĩa tiếng Việt, nhiều nghĩa cách nhau bằng dấu phẩy `,`)_
  7. `Hoàn cảnh sử dụng`
  8. `Đồng / Trái nghĩa`
  9. `Ví dụ`
  10. `status` _(`Pass`, `Later`, `FALSE`, hoặc để trống)_

### Cách 3: Dùng dữ liệu mẫu để trải nghiệm ngay

- Bấm **"Dùng dữ liệu mẫu (12 từ A1–B2)"** để nạp nhanh 12 từ & cụm từ mẫu (gồm cả cụm có khoảng trắng và dấu câu như `Instead of`, `To think that...`, `So what if...?`).

### Cách 4: Chọn chế độ Gộp hay Thay thế khi Import

- **Gộp thêm (tránh trùng):** Giữ nguyên toàn bộ từ hiện có cùng `status` đã học, chỉ thêm những từ mới chưa tồn tại (so sánh theo `Từ vựng` không phân biệt hoa/thường).
- **Thay thế toàn bộ:** Xóa kho cũ và nạp mới hoàn toàn từ nguồn vừa chọn.

> **Sao lưu dữ liệu (Export):** Bất cứ lúc nào, bạn có thể vào **Dữ liệu → Xuất `.xlsx` hoặc Xuất `.csv`** để tải toàn bộ kho từ kèm `status` mới nhất về máy hoặc upload ngược lại lên Google Sheets.

---

## 3. Chi tiết các tính năng chính

### A. Bộ lọc & Thiết lập phiên học (`Học tập`)

- **Thống kê nhanh:** Tổng số từ, số từ `Pass`, `Later`, `FALSE`, và `Chưa học`.
- **Bộ lọc đa điều kiện:**
  - Lọc theo nhiều `Level` cùng lúc (A1, A2, B1, B2...).
  - Lọc theo `status` (`Chưa học`, `FALSE`, `Later`, `Pass`).
  - Lọc theo `Từ loại` (`n`, `v`, `adj`, `phrase`, `structure`...).
- **Tùy chọn phiên học:**
  - **Trộn ngẫu nhiên (Shuffle):** Đảo thứ tự từ mỗi phiên để tránh học vẹt theo vị trí.
  - **Giới hạn số từ/phiên:** `10`, `20`, `30`, `50` hoặc `Tất cả`.

### B. Chế độ 1: Việt → Anh (Gõ từng ký tự — Hangman)

- Hiển thị `Nghĩa` tiếng Việt, `Level`, `Từ loại`, và nút bật/tắt gợi ý `Hoàn cảnh sử dụng`.
- Các ô chữ hiển thị theo độ dài của từ; **khoảng trắng và dấu câu** (`.`, `?`, `-`, `'`, `...`) tự động hiện sẵn và tự bỏ qua khi gõ.
- **Gõ trực tiếp trên bàn phím** (trên điện thoại: chạm vào khu vực ô chữ để mở bàn phím ảo):
  - Gõ đúng chữ cái (không phân biệt hoa/thường) → tự điền và nhảy sang ô kế tiếp.
  - Gõ sai → ô hiện tại nháy đỏ + rung nhẹ báo lỗi, cộng vào số lần gõ sai và giữ nguyên vị trí.
- **Nút `Guess (Gợi ý)` (phím tắt `Tab`):** Tự động điền 1 ký tự tiếp theo đang thiếu.
- **Nút `Xem đáp án`:** Mở toàn bộ từ và chuyển ngay sang thẻ ôn tập chi tiết.

### C. Chế độ 2: Anh → Việt (Nghe & Gõ nghĩa)

- Hiển thị `Từ vựng`, `Level`, `Từ loại`, `Phát âm (US)` và nút **Nghe phát âm (US)**.
- Ô nhập tiếng Việt hỗ trợ đầy đủ bộ gõ **Telex / VNI**, nhấn `Enter` để kiểm tra.
- **Chấm điểm thông minh:** Nếu một từ có nhiều nghĩa đồng nghĩa ngăn cách bằng dấu `,` / `;` / `/` (ví dụ: _"Không ngờ rằng, nghĩ lại mới thấy"_), bạn chỉ cần gõ đúng **1 trong các nghĩa** (hỗ trợ cả trường hợp gõ thiếu dấu hoặc lệch 1–2 ký tự) là được tính đúng và hiện đáp án đầy đủ để đối chiếu.

### D. Màn hình ôn sâu sau mỗi từ (Feedback Card)

- Tự động phát âm tiếng Anh giọng `en-US` (có thể bật/tắt **Auto-play** trên header hoặc ngay trên thẻ).
- Hiển thị đầy đủ: `Phát âm (US)`, `Tiếng âm (VN)`, `Nghĩa`, `Hoàn cảnh sử dụng`, `Đồng / Trái nghĩa`, `Ví dụ` (có nút **Nghe ví dụ**).
- **Cập nhật trạng thái nhanh (tự động lưu IndexedDB):**
  - Phím `1` hoặc nút xanh lá: **`Pass`** (đã thuộc chắc)
  - Phím `2` hoặc nút vàng: **`Later`** (nhớ mang máng, cần ôn lại)
  - Phím `3` hoặc nút đỏ: **`FALSE`** (chưa nhớ / gõ sai nhiều)
- Nhấn **`Enter`** hoặc bấm **Từ tiếp theo** để qua câu mới cực nhanh.

### E. Kho từ vựng (`Kho từ`) & Tổng kết phiên học

- Tab **Kho từ** cho phép tìm kiếm nhanh theo từ vựng/nghĩa/level/từ loại, bấm nghe phát âm và đổi `status` trực tiếp từng dòng.
- Sau khi hoàn thành phiên học, màn hình tổng kết hiển thị tỷ lệ **Đúng không cần Guess**, số lần **Guess**, số lần **gõ sai** và có nút **"Ôn lại các từ cần củng cố"** để học lại ngay các từ vừa làm sai / đánh dấu `FALSE` hoặc `Later`.

### F. Giao diện & Phím tắt

- Hỗ trợ **Dark / Light Mode** (nút Mặt trăng / Mặt trời trên góc phải header).
- **Bảng phím tắt nhanh:**
  - Trong Chế độ 1 (Hangman): Gõ phím chữ/số trực tiếp, nhấn `Tab` để **Guess**.
  - Trong Chế độ 2 (Anh → Việt): Nhấn `Enter` để kiểm tra đáp án.
  - Ở Feedback Card: `1` = Pass, `2` = Later, `3` = FALSE, `Enter` = Từ tiếp theo.

---

## 4. Lộ trình học từ vựng hợp lý & hiệu quả

Để nhớ sâu cả **mặt chữ, phát âm, chính tả và ngữ cảnh**, bạn nên áp dụng quy trình 4 bước theo vòng lặp (Spaced Repetition):

### Bước 1: Chia nhỏ phiên học (15–20 từ/lần)

- Chọn **1 Level** (ví dụ `B1` hoặc `B2`) + lọc `status` là **`Chưa học`** + bật **Shuffle** + đặt giới hạn **`20 từ/phiên`**.
- Học quá nhiều từ một lúc dễ gây quá tải; 15–20 từ mất khoảng 5–10 phút và đạt độ tập trung cao nhất.

### Bước 2: Vòng 1 — Làm quen thụ động bằng chế độ `Anh → Việt`

- Bật **Auto-play audio** để nghe phát âm ngay khi từ xuất hiện.
- Đọc to theo máy khi thấy **Feedback Card** (xem kỹ `Tiếng âm (VN)`, `Hoàn cảnh sử dụng` và bấm **Nghe ví dụ**).
- Phân loại trung thực bằng phím `1 / 2 / 3`:
  - Nhớ ngay → **`Pass`**
  - Nhớ mang máng / cần xem ví dụ mới nhớ → **`Later`**
  - Quên hẳn → **`FALSE`**

### Bước 3: Vòng 2 — Luyện nhớ chủ động & chính tả bằng chế độ `Việt → Anh`

- Lọc các từ có `status` là **`FALSE`** và **`Later`** (hoặc bấm nút **"Ôn lại các từ cần củng cố"** cuối phiên).
- Chuyển sang **Chế độ 1: Việt → Anh (Hangman)**. Việc tự gõ lại từng chữ cái giúp kích hoạt trí nhớ chủ động (Active Recall) và sửa triệt để lỗi chính tả.
- Khi nào bạn gõ đúng **không cần dùng `Guess`** và nhớ được cách dùng trong câu → nâng trạng thái lên **`Pass`**.

### Bước 4: Ôn định kỳ & Sao lưu hàng tuần

- **Mỗi ngày:** Dành 5 phút quét lại danh sách lọc `FALSE` + `Later` trước khi học từ mới.
- **Cuối tuần:** Lọc `Pass` + bật **Shuffle** + chọn `20 từ` để ôn ngẫu nhiên chống quên; sau đó bấm **Dữ liệu → Xuất `.xlsx`** để lưu bản dự phòng mới nhất kèm toàn bộ tiến độ `status`.
