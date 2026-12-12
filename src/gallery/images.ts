import {SHARE_CONFIG, type MemoryDefinition} from '../config';

export function memoryIndex(index: number, offset: number, count: number): number {
  return count ? ((index + offset) % count + count) % count : -1;
}

// Keep uploads local, and store only the resized image in the session.
export async function prepareMemory(file: File): Promise<MemoryDefinition> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > SHARE_CONFIG.maxImageFileSizeBytes) {
    throw new Error('Chỉ hỗ trợ JPEG, PNG hoặc WebP tối đa 15 MB.');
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
    const encode = (type:string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, .82));
    let blob = await encode('image/webp');
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg');
    if (!blob || blob.size > SHARE_CONFIG.maxCompressedImageBytes) {
      let quality = .68;
      while (blob && blob.size > SHARE_CONFIG.maxCompressedImageBytes && quality > .42) {
        blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        quality -= .08;
      }
    }
    if (!blob || blob.size > SHARE_CONFIG.maxCompressedImageBytes) throw new Error('Ảnh sau nén vẫn vượt quá 450 KB.');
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
