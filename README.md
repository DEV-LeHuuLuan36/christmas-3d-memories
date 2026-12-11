# Giáng sinh vui vẻ · Christmas 3D Memories

Thiệp Giáng sinh 3D tương tác tối giản, nơi cây thông ánh champagne, tuyết và bướm tạo thành một không gian kỷ niệm nhẹ nhàng — có thể cá nhân hóa tên, album ảnh và chia sẻ bằng một liên kết ngắn.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-f3d59b?style=flat-square&logo=github)](https://dev-lehuuluan36.github.io/christmas-3d-memories/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-black?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?style=flat-square&logo=githubactions)](https://pages.github.com/)

## Live Demo

**[Mở thiệp Giáng sinh 3D](https://dev-lehuuluan36.github.io/christmas-3d-memories/)**

Kéo để xoay camera, chạm vào cây để hiện/ẩn album. Bấm một khung ảnh để mở Pure Image Zoom Lightbox.

## Tính năng nổi bật

### Cảnh 3D & hiệu ứng
- Cây thông hạt sáng champagne xoắn ốc dựng từ gốc lên ngọn, phát sáng theo chu kỳ rồi lặp lại.
- Tuyết hai lớp parallax, bướm pastel bay chậm và ánh sáng navy–champagne tiết chế.
- Cây thông luôn giữ nguyên hình dáng; trạng thái album không làm biến dạng hoặc thay thế cây.

### Hai chế độ ảnh kỷ niệm
- **Xoay quanh cây:** Polaroid nhỏ rải quanh tán cây theo golden angle, nhấp nhô và luôn hướng về camera.
- **Ảnh rơi:** khung ảnh rơi liên tục từ trên xuống, sway nhẹ, tự quay lại từ đỉnh và luôn nằm ngang bằng hoặc phía sau cây theo hướng camera.
- Lightbox chỉ phóng to duy nhất ảnh, không có hộp chữ hoặc nút thừa.

### Cá nhân hóa & chia sẻ
- Sửa inline tên người nhận; trang mở bình thường giữ URL sạch.
- Trong **Chỉnh sửa → Nhạc nền**, chọn MP3, M4A, OGG hoặc WebM chỉ có âm thanh, tối đa **5 MB**. Nhạc phát lặp trong phiên; bấm **×** cạnh tên tệp để gỡ bài đang dùng, phát lại nhạc Giáng sinh mặc định và mở lại nút chọn bài mới. Chỉ khi bấm **Chia sẻ link**, tệp mới được tải lên Cloudinary. Người nhận bật **Nhạc** để nghe bài được gửi.
- Album tối đa **20 ảnh**, gồm 16 poster mùa đông có sẵn (có thể xóa) và ảnh tải từ máy.
- Ảnh local không tự upload. Khi bấm **Chia sẻ link**, ảnh riêng mới được nén/upload lên Cloudinary và metadata được đóng gói thành manifest Raw để tạo link gọn `?g=<id>`.
- Có tương thích ngược với liên kết cũ dùng `?to=...&m=...&p=...`.

### Responsive
- Tối ưu cho desktop, mobile và màn hình cảm ứng.
- Renderer giới hạn pixel ratio tối đa 2, texture ảnh được resize trước khi đưa vào WebGL, tài nguyên được dispose khi xóa hoặc thoát.

## Công nghệ

- Vite · TypeScript · Three.js thuần
- WebGL với `MeshBasicMaterial`, Canvas texture sRGB và OrbitControls
- Playwright cho kiểm thử tương tác desktop/mobile
- Cloudinary Unsigned Upload + Raw manifest cho chia sẻ ảnh theo yêu cầu
- GitHub Actions + GitHub Pages

## Cấu trúc thư mục

```text
index.html               Khung trang và chữ ký tác giả
src/styles.css           Bố cục responsive, thanh điều khiển và lightbox
public/photos/           Ảnh demo SVG
public/audio/            Giai điệu mặc định đóng gói sẵn
src/config.ts            Tên, lời chúc, nhạc, ảnh mẫu, Cloudinary và giới hạn album
src/main.ts              Wiring state album, UI và scene
src/scene/               Cây thông, tuyết, bướm, ánh sáng, render loop
src/gallery/             Texture, Polaroid, orbit/fall, lightbox data và sharing
src/ui/                  Thanh điều khiển, album editor, recipient, lightbox
tests/                   Kiểm thử Playwright trên desktop và mobile
.github/workflows/deploy.yml  Kiểm tra, đóng gói và triển khai GitHub Pages
```

## Chạy local

Yêu cầu Node.js hiện đại và npm:

```bash
npm install
npm run dev
```

Kiểm tra bản production và test:

```bash
npm run build
npm run preview
npx playwright install chromium   # chạy một lần nếu máy chưa có Chromium
npm test
```

## Tùy chỉnh

1. **Ảnh demo:** thay các file trong `public/photos/` hoặc cập nhật danh sách `memories` trong `src/config.ts`. Giữ tiền tố `import.meta.env.BASE_URL` cho đường dẫn ảnh nội bộ; không commit ảnh riêng tư.
2. **Tên, lời chúc, nhạc:** sửa `giftConfig` trong `src/config.ts`. Giữ `audioUrl` trỏ tới tệp nhạc mặc định trong `public/audio/`.
3. **Chia sẻ Cloudinary:** cấu hình `cloudinaryCloudName`, `cloudinaryUploadPreset` và `maxPhotos` trong `SHARE_CONFIG`. Preset phải là **Unsigned Upload Preset** được phép upload `image`, `video` (nhạc) và `raw`; không đặt API secret trong frontend.
4. **GitHub Pages:** giữ `base: '/christmas-3d-memories/'` trong `vite.config.ts`. Khi push lên `main`, workflow chỉ tải artifact và triển khai nếu TypeScript, build và toàn bộ test Playwright đều đạt.

## Quy ước phát hành

Trước khi commit/push:

```bash
npx tsc --noEmit
npm run build
npm test
git diff --check
```

Repository này dùng GitHub Pages và không chứa secret hoặc dữ liệu riêng tư của người dùng.

## Tác giả & Đồng sáng lập

- **Tác giả & Sáng lập:** [**DEV-LeHuuLuan36**](https://github.com/DEV-LeHuuLuan36).
- **Đồng sáng lập / Hỗ trợ phát triển AI:** **Gemini** — kiến trúc trải nghiệm, định hướng thẩm mỹ và kỹ thuật; **Codex** — triển khai mã nguồn, kiểm thử và CI/CD.
