# AGENTS.md — quy ước làm việc

- Đọc `CLAUDE.md` trước khi sửa mã; giữ nguyên cây thông trung tâm và các hiệu ứng 3D đang chạy tốt.
- Dùng một nguồn state album cho UI và cảnh; không tự thêm query vào thanh địa chỉ. Chia sẻ dùng Cloudinary manifest `?g=<id>`, tối đa 20 ảnh, chỉ upload khi người dùng bấm chia sẻ.
- Không đưa logic morph cũ trở lại. `orbit` và `fall` chỉ điều khiển ảnh; cây, tuyết và bướm luôn hoạt động độc lập.
- Ưu tiên thay đổi nhỏ, dispose tài nguyên Three.js/Blob URL đúng cách và giữ hỗ trợ mobile.
- Trước khi commit/push phải chạy `npx tsc --noEmit`, `npm run build`, `npm test`, `git diff --check` và đọc kết quả thật.