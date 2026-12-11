# Giáng sinh vui vẻ

Thiệp mùa đông tương tác bằng Three.js, TypeScript và Vite. Kéo để xoay góc nhìn, chạm cây để hiện hoặc ẩn ảnh mà không đổi dáng cây. Nút **Hiệu ứng** chuyển giữa ảnh xoay quanh tán cây và ảnh rơi liên tục. Chạm một khung để chỉ xem ảnh gốc; chạm lần nữa hoặc nhấn Esc để đóng. Nhạc chuông nhẹ được tạo riêng cho demo, chỉ phát khi bật.

## Chạy thử

Với Node 24 và npm: `npm ci` rồi `npm run dev`. Để kiểm tra bản production: `npm run build` rồi `npm run preview`. Kiểm thử trình duyệt: `npx playwright install chromium` rồi `npm test`.

## Cá nhân hóa ở hai nơi

1. `public/photos/`: đặt ảnh của bạn vào đây. Nên dùng JPEG/WebP đã thu nhỏ cho album lớn.
2. `src/config.ts`: sửa người nhận, tiêu đề, lời chúc, URL nhạc và danh sách ảnh (tên file, ngày, caption). Dùng `import.meta.env.BASE_URL` cho tài nguyên nội bộ; bỏ `audioUrl` nếu không dùng nhạc.

Nhấn bút chì bên dòng **Gửi**, nhập tên rồi nhấn Enter hoặc ✓. Sao chép địa chỉ có `?to=` để chia sẻ đúng người nhận. Tên trong liên kết được ưu tiên hơn tên lưu trên máy.

Album chứa tối đa 20 ảnh, tính cả ảnh mẫu. Ảnh chọn từ máy được thu nhỏ trong trình duyệt và chưa rời khỏi thiết bị. Chỉ khi bấm **Chia sẻ link** (trong album hoặc cạnh tên người nhận), ứng dụng mới tải ảnh riêng lên Cloudinary và gửi URL cho TinyURL. Nếu không rút gọn được, link gốc vẫn dùng được. Ai có link đều xem được ảnh được tặng; xóa ảnh khỏi album không xóa bản đã chia sẻ trên Cloudinary. Không mở link quà thì trang chỉ hiện bộ ảnh mặc định.

## GitHub Pages

Vite dùng base `/christmas-3d-memories/`. Workflow **Publish Pages** triển khai bản build trên `main` bằng GitHub Actions. Cấu hình unsigned preset trong `src/config.ts`; không đặt API secret trong mã frontend.
