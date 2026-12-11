import type { MemoryDefinition } from '../config';

export function memoryIndex(index: number, offset: number, count: number): number {
  return count ? ((index + offset) % count + count) % count : -1;
}

// Keep uploads local, and store only the resized image in the session.
export async function prepareMemory(file: File): Promise<MemoryDefinition> {
  if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) {
    throw new Error('Chỉ hỗ trợ ảnh tối đa 12 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không thể xử lý ảnh.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Không thể lưu ảnh.')), 'image/webp', .88);
    });
    return {
      id: crypto.randomUUID(),
      isDefault: false,
      imageUrl: URL.createObjectURL(blob),
      title: file.name.replace(/\.[^.]+$/, '') || 'Kỷ niệm mới',
      caption: 'Ảnh được thêm trong phiên này.',
      date: new Intl.DateTimeFormat('vi').format(new Date()),
    };
  } finally {
    bitmap.close();
  }
}
