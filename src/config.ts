export const SHARE_CONFIG = {
  cloudinaryCloudName: 'ftdv3vzk',
  cloudinaryUploadPreset: 'christmas_gift',
  maxPhotos: 20,
  maxAudioSizeBytes: 5 * 1024 * 1024,
} as const;

export interface GiftConfig {
  title: string;
  recipient: string;
  greeting: string;
  audioUrl?: string;
}

export interface MemoryDefinition {
  id: string;
  imageUrl: string;
  isDefault: boolean;
  cloudinaryId?: string;
  title: string;
  caption: string;
  date: string;
}

export const giftConfig: GiftConfig = {
  audioUrl: `${import.meta.env.BASE_URL}audio/nocturne.wav`,
  title: 'Giáng sinh vui vẻ',
  recipient: 'người mình thương',
  greeting: 'Chúc bạn một mùa Giáng sinh thật ấm áp.',
};

const demoMemories = [
  ['Ánh đèn đầu đông', 'Góc phố sáng lên khi trời vừa tối.', '01/12'],
  ['Một tách cacao', 'Hai tay ôm cốc ấm.', '05/12'],
  ['Bưu thiếp', 'Vài dòng viết tay gửi từ xa.', '08/12'],
  ['Chiều lặng', 'Một thoáng yên tĩnh trước khi phố lên đèn.', '11/12'],
  ['Vệt sao', 'Ngẩng lên đúng lúc bầu trời trong nhất.', '14/12'],
  ['Gói quà nhỏ', 'Chiếc nơ hơi lệch, nhưng vừa đủ xinh.', '18/12'],
  ['Đêm Giáng sinh', 'Ở lại lâu hơn một chút bên ánh đèn.', '24/12'],
  ['Sáng hôm sau', 'Mở cửa sổ và để mùa đông ùa vào.', '25/12'],
] as const;

export const memories: MemoryDefinition[] = demoMemories.map(([title, caption, date], index) => {
  const id = `memory-${String(index + 1).padStart(2, '0')}`;
  return { id, isDefault: true, title, caption, date, imageUrl: `${import.meta.env.BASE_URL}photos/${id}.svg` };
});

