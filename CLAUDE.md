# Christmas 3D Memories — quy ước bảo trì

## Mục tiêu
Thiệp Giáng sinh 3D cinematic minimalist chạy bằng Vite, TypeScript và Three.js thuần; tối ưu desktop/mobile, màu navy sâu, champagne gold và trắng bạc dịu. Không dùng neon, rainbow lighting, cây nón nhựa hoặc bloom quá mạnh.

## Kiến trúc bất biến
- Chỉ có **một cảnh Three.js**. Cây thông hạt vàng champagne xoắn ốc, ngôi sao đỉnh, tuyết hai lớp parallax và đàn bướm đa sắc luôn ở trung tâm; vòng lặp dựng từ gốc lên ngọn, phát sáng khoảng 4 giây rồi lặp lại.
- Cây thông **không bao giờ morph, bẹp, biến thành đĩa/ngân hà hoặc bị ẩn** vì trạng thái album. `isPhotosVisible` chỉ điều khiển ảnh; `photoEffectMode` chỉ nhận `'orbit' | 'fall'`.
- `orbit`: Polaroid rải bằng golden angle quanh cây, bob nhẹ, luôn nhìn về camera.
- `fall`: Polaroid rơi liên tục với `fallY -= fallSpeed * dt`, wrap ở đáy, sway ngang và depth không âm theo camera để nằm ngang bằng hoặc phía sau cây. Không để `lerp` tĩnh kéo ngược `y`; chỉ blend ngắn khi đổi mode.
- Pure Image Zoom Lightbox chỉ hiển thị một `<img>`, nền blur tối, không caption/nút/modal chrome; đóng bằng click hoặc `Esc`, tạm dừng riêng mô phỏng ảnh.

## UI và dữ liệu
- Tiêu đề là `Giáng sinh vui vẻ`; dòng `Gửi <tên>` sửa inline và **không ghi query vào URL**.
- Thanh đáy đúng 3 nút, theo thứ tự: `Nhạc`, `Chỉnh sửa album`, `Hiệu ứng`.
- Album là single source of truth dùng chung cho panel và cảnh 3D. Tối đa 20 ảnh; thêm/xóa/cập nhật phải phản ánh ngay ở cả hai nơi. Ảnh demo có `isDefault: true`; `Xóa ảnh mẫu` chỉ xóa demo.
- Ảnh người dùng chỉ ở local sau khi chọn. Chỉ nút `Chia sẻ link` mới upload Cloudinary Unsigned; khi đó tạo manifest Raw `{to, m, p}` và link gọn `?g=<id>`. Trang mở bình thường không có query; vẫn đọc tương thích `?to=...&m=...&p=...`.
- `src/config.ts` là nơi tập trung tên mặc định, lời chúc, nhạc, giới hạn 20 ảnh và Cloudinary preset. Ảnh demo nằm trong `public/photos/`.

## Cấu trúc và hiệu năng
- `src/main.ts`: wiring state duy nhất, scene và UI.
- `src/scene/`: cây, tuyết, bướm, ánh sáng và vòng lặp render.
- `src/gallery/`: ảnh, texture, Polaroid, orbit/fall và chia sẻ.
- `src/ui/`: controls, album editor, recipient và lightbox.
- `public/photos/`: asset demo; `.github/workflows/deploy.yml`: GitHub Pages.
- Pixel ratio tối đa 2, resize ảnh trước khi tạo texture, ảnh dùng `MeshBasicMaterial`/sRGB và không nhận bloom. Dispose geometry/material/texture/renderer khi xóa hoặc teardown.
- Giữ camera responsive, `controls.minDistance` khoảng 32% khoảng cách fit mặc định, `100dvh`, hỗ trợ touch và phân biệt tap với kéo OrbitControls.

## Kiểm tra và phát hành
Trước khi commit/push chạy đủ:

```text
npx tsc --noEmit
npm run build
npm test
git diff --check
```

Deploy dùng GitHub Pages Actions trên `main`, base Vite là `/christmas-3d-memories/`. Không commit secret, dữ liệu riêng tư, `.claude/` hoặc file nháp nội bộ.