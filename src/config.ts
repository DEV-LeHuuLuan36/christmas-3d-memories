export const SHARE_CONFIG = {
  cloudinaryCloudName: 'ftdv3vzk',
  cloudinaryUploadPreset: 'christmas_gift',
  maxPhotos: 20,
  maxAudioSizeBytes: 5 * 1024 * 1024,
  maxImageFileSizeBytes: 15 * 1024 * 1024,
  maxCompressedImageBytes: 450 * 1024,
  maxNameLength: 60,
  maxGreetingLength: 140,
  maxLetterLength: 1200,
  maxManifestBytes: 4 * 1024,
  shareCooldownMs: 15_000,
  maxSharesPerHour: 10,
} as const;

export type BaseTheme = 'champagne' | 'rose' | 'arctic' | 'evergreen';
export type Theme = BaseTheme | 'aurora' | `custom:#${string}`;

export interface GiftConfig {
  title: string;
  recipient: string;
  greeting: string;
  letterTitle: string;
  letter: string;
  signature: string;
  audioUrl: string;
  theme: Theme;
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
  letterTitle: 'Lá thư Giáng sinh',
  letter: 'Mong những ngày cuối năm của bạn thật dịu dàng, có ánh đèn ấm và những điều nhỏ bé đáng nhớ.',
  signature: 'Thương mến,',
  theme: 'champagne',
};

export const THEME_COLORS: Record<BaseTheme, string> = {
  champagne: '#f3d59b',
  rose: '#f2a7b8',
  arctic: '#8fd3ff',
  evergreen: '#43a378',
};

export function isTheme(value: unknown): value is Theme {
  return value === 'champagne' || value === 'rose' || value === 'arctic' ||
    value === 'evergreen' || value === 'aurora' ||
    (typeof value === 'string' && /^custom:#[0-9a-fA-F]{6}$/.test(value));
}

const demoMemories = [
  ['Ánh đèn đầu đông', 'Góc phố sáng lên khi trời vừa tối.', '01/12'],
  ['Một tách cacao', 'Hai tay ôm cốc ấm.', '05/12'],
  ['Bưu thiếp', 'Vài dòng viết tay gửi từ xa.', '08/12'],
  ['Chiều lặng', 'Một thoáng yên tĩnh trước khi phố lên đèn.', '11/12'],
  ['Vệt sao', 'Ngẩng lên đúng lúc bầu trời trong nhất.', '14/12'],
  ['Gói quà nhỏ', 'Chiếc nơ hơi lệch, nhưng vừa đủ xinh.', '18/12'],
  ['Đêm Giáng sinh', 'Ở lại lâu hơn một chút bên ánh đèn.', '24/12'],
  ['Sáng hôm sau', 'Mở cửa sổ và để mùa đông ùa vào.', '25/12'],
  ['Đèo trong sương', 'Sương đậu trên vai núi.', '26/12'],
  ['Bên ô cửa', 'Một ô cửa còn sáng giữa đêm.', '26/12'],
  ['Trăng khuyết', 'Trăng mắc trên đầu cành.', '27/12'],
  ['Mặt hồ đông', 'Gió lướt qua lớp băng mỏng.', '28/12'],
  ['Dấu chân trên tuyết', 'Hai hàng dấu chân khuất sau triền dốc.', '29/12'],
  ['Ngọn nến muộn', 'Sáp nến còn thơm khi nhà đã ngủ.', '30/12'],
  ['Chuông giao thừa', 'Tiếng chuông ngân qua mái phố.', '31/12'],
  ['Nắng đầu năm', 'Vệt nắng đầu tiên chạm thềm nhà.', '01/01'],
] as const;

export const memories: MemoryDefinition[] = demoMemories.map(([title, caption, date], index) => {
  const id = `memory-${String(index + 1).padStart(2, '0')}`;
  return { id, isDefault: true, title, caption, date, imageUrl: `${import.meta.env.BASE_URL}photos/${id}.svg` };
});

