# Hệ thống Soạn thảo Văn bản Nội bộ - Trường THPT Phạm Ngũ Lão

- **Google Apps Script Web App URL:** `https://script.google.com/macros/s/AKfycbxSnfPYnqZlALwBgAQS4poG8a51nBRz8nBimPlvxB7XtdrwRZTdi7gPH8eG3xDvq1TlAA/exec`

## Cấu trúc thư mục
- `index.html`: Giao diện người dùng (Bootstrap 5, xem trước trang A4 theo NĐ 30/2020/NĐ-CP).
- `presets.js`: Cấu hình mặc định đơn vị (Trường, Đảng, Đoàn) và danh mục chức vụ / người ký.
- `app.js`: Xử lý sự kiện, xem trước file `.docx` / `.xlsx`, lưu bản nháp & mẫu, gọi API tới Apps Script Web App.
- `Code.gs`: Backend Google Apps Script (xử lý `doGet` / `doPost`, chuyển đổi & định dạng Doc/Sheet, đánh số trang từ trang 2, xuất `.docx` / `.pdf`).

## Hướng dẫn triển khai nhanh
1. **Google Apps Script (`Code.gs`):** Dán nội dung `Code.gs` vào dự án Apps Script, bật dịch vụ nâng cao **Drive API** và **Google Docs API**, sau đó Deploy dưới dạng **Web app** (Execute as: *Me*, Who has access: *Anyone* hoặc theo phân quyền đơn vị).
2. **Frontend (`index.html`, `presets.js`, `app.js`):** Đưa các file này lên GitHub Pages (hoặc hosting tĩnh). `GAS_WEBAPP_URL` đã được gắn sẵn liên kết Web App của bạn.
