# Giáng sinh vui vẻ

Thiệp mùa đông tương tác bằng Three.js, TypeScript và Vite. Kéo để xoay góc nhìn, chạm cây để hiện hoặc ẩn ảnh mà không đổi dáng cây. Nút **Hiệu ứng** chuyển giữa ảnh xoay quanh tán cây và ảnh rơi liên tục. Chạm một khung để chỉ xem ảnh gốc; chạm lần nữa hoặc nhấn Esc để đóng. Nhạc chuông nhẹ được tạo riêng cho demo, chỉ phát khi bật.

## Chạy thử

Với Node 24 và npm: `npm ci` rồi `npm run dev`. Để kiểm tra bản production: `npm run build` rồi `npm run preview`. Kiểm thử trình duyệt: `npx playwright install chromium` rồi `npm test`.

## Cá nhân hóa ở hai nơi

1. `public/photos/`: đặt ảnh của bạn vào đây. Nên dùng JPEG/WebP đã thu nhỏ cho album lớn.
2. `src/config.ts`: sửa người nhận, tiêu đề, lời chúc, URL nhạc và danh sách ảnh (tên file, ngày, caption). Dùng `import.meta.env.BASE_URL` cho tài nguyên nội bộ; bỏ `audioUrl` nếu không dùng nhạc.

Nhấn bút chì bên dòng **Gửi**, nhập tên rồi nhấn Enter hoặc ✓. Sao chép địa chỉ có `?to=` để chia sẻ đúng người nhận. Tên trong liên kết được ưu tiên hơn tên lưu trên máy.

Ảnh thêm trong **Chỉnh sửa album → + Thêm ảnh** chỉ ở phiên hiện tại, được resize tối đa 1024 px, không gửi lên máy chủ.

## GitHub Pages

Repo được bàn giao private. Không có trigger deploy khi push. Sau quyết định **public & deploy**, chuyển public, chọn GitHub Actions làm nguồn Pages rồi chạy thủ công workflow **Publish Pages** trên `main`. Vite tự lấy tên repo từ `GITHUB_REPOSITORY` để tạo base URL khi build trong Actions.
