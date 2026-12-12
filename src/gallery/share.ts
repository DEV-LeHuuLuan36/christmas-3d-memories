import {giftConfig, memories, SHARE_CONFIG, type MemoryDefinition, type Theme} from '../config';
import type {PhotoEffectMode} from './sheet';

const {cloudinaryCloudName: cloud, cloudinaryUploadPreset, maxPhotos} = SHARE_CONFIG;
const validImageId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9_/-]+$/.test(id);
const validManifestId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9_./-]+$/.test(id) && id.split('/').every(part => part && part !== '.' && part !== '..');

interface GiftManifest {
  to?: unknown;
  m?: unknown;
  p?: unknown;
  a?: unknown;
  w?: unknown;
  l?: unknown;
  h?: unknown;
  s?: unknown;
  c?: unknown;
}

export interface GiftState {
  mode: PhotoEffectMode;
  entries: MemoryDefinition[];
  visible: boolean;
  recipient?: string;
  audioId?: string;
  greeting: string;
  letterTitle: string;
  letter: string;
  signature: string;
  theme: Theme;
  shared: boolean;
}

function sharedEntries(ids: string[]) {
  return ids.map((id, index): MemoryDefinition => ({
    id: `shared:${id}`,
    cloudinaryId: id,
    isDefault: false,
    title: `Kỷ niệm ${index + 1}`,
    date: '',
    caption: '',
    imageUrl: `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,w_900/${id}`,
  }));
}

function parseManifest(data: GiftManifest): GiftState {
  const ids = Array.isArray(data.p)
    ? [...new Set(data.p.filter(validImageId))].slice(0, maxPhotos)
    : [];
  const entries = sharedEntries(ids);
  return {
    audioId: validManifestId(data.a) ? data.a : undefined,
    mode: data.m === 'fall' ? 'fall' : 'orbit',
    entries: entries.length ? entries : memories.slice(0, maxPhotos),
    visible: entries.length > 0,
    recipient: typeof data.to === 'string' && data.to.trim() ? data.to.trim() : undefined,
    greeting: typeof data.w === 'string' ? data.w.slice(0, SHARE_CONFIG.maxGreetingLength) : giftConfig.greeting,
    letterTitle: typeof data.h === 'string' && data.h.trim() ? data.h.slice(0, 120) : giftConfig.letterTitle,
    letter: typeof data.l === 'string' ? data.l.slice(0, SHARE_CONFIG.maxLetterLength) : giftConfig.letter,
    signature: typeof data.s === 'string' && data.s.trim() ? data.s.slice(0, 120) : giftConfig.signature,
    theme: data.c === 'rose' || data.c === 'arctic' || data.c === 'evergreen' ? data.c : 'champagne',
    shared: true,
  };
}

export async function readGift(params: URLSearchParams): Promise<GiftState> {
  const manifestId = params.get('g');
  if (manifestId && validManifestId(manifestId)) {
    try {
      const response = await fetch(
        `https://res.cloudinary.com/${cloud}/raw/upload/${manifestId}`,
        {credentials: 'omit'},
      );
      if (response.ok) return parseManifest(await response.json() as GiftManifest);
    } catch {
      // A broken shared manifest falls back to the legacy query/default gift.
    }
  }

  const audioId = params.get('a');
  const ids = [...new Set((params.get('p') ?? '').split(',').filter(validImageId))].slice(0, maxPhotos);
  const entries = sharedEntries(ids);
  return {
    audioId: validManifestId(audioId) ? audioId : undefined,
    mode: params.get('m') === 'fall' ? 'fall' : 'orbit',
    entries: entries.length ? entries : memories.slice(0, maxPhotos),
    visible: entries.length > 0,
    recipient: params.get('to')?.trim() || undefined,
    greeting: giftConfig.greeting,
    letterTitle: giftConfig.letterTitle,
    letter: giftConfig.letter,
    signature: giftConfig.signature,
    theme: 'champagne',
    shared: false,
  };
}

export async function uploadPhoto(memory: MemoryDefinition, signal: AbortSignal) {
  if (!memory.imageUrl.startsWith('blob:')) throw new Error('Ảnh không có trên máy.');
  const local = await fetch(memory.imageUrl, {signal});
  const blob = await local.blob();
  if (blob.size > SHARE_CONFIG.maxCompressedImageBytes) throw new Error('Ảnh sau nén vẫn vượt quá 450 KB.');
  const hash = await digestBlob(blob);
  try {
    const cached = sessionStorage.getItem(`christmas-photo:${hash}`);
    if (cached && validImageId(cached)) return cached;
  } catch { /* Storage is optional. */ }
  const form = new FormData();
  form.append('file', blob, blob.type === 'image/webp' ? 'memory.webp' : 'memory.jpg');
  form.append('upload_preset', cloudinaryUploadPreset);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
    {method: 'POST', body: form, signal},
  );
  if (!response.ok) throw new Error('Không tải được ảnh lên Cloudinary.');
  const {public_id: id} = await response.json();
  if (!validImageId(id)) throw new Error('Cloudinary trả về mã ảnh không hợp lệ.');
  try { sessionStorage.setItem(`christmas-photo:${hash}`, id); } catch { /* Storage is optional. */ }
  return id;
}

export function sharedAudioUrl(id: string) {
  return `https://res.cloudinary.com/${cloud}/video/upload/f_mp3,q_auto:eco/${id}`;
}

export async function uploadAudio(file: File, signal: AbortSignal): Promise<string> {
  if (!isSupportedAudio(file)) throw new Error('Không hỗ trợ định dạng nhạc này.');
  const body = new FormData();
  body.append('file', file);
  body.append('upload_preset', cloudinaryUploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, {method:'POST', body, signal});
  if (!response.ok) throw new Error('Không tải được nhạc lên Cloudinary.');
  const {public_id} = await response.json();
  if (!validManifestId(public_id)) throw new Error('Mã nhạc không hợp lệ.');
  return public_id;
}

async function uploadManifest(
  name: string,
  mode: PhotoEffectMode,
  ids: string[],
  signal: AbortSignal,
  audioId?: string,
  greeting = giftConfig.greeting,
  letter = giftConfig.letter,
  theme: Theme = giftConfig.theme,
  letterTitle = giftConfig.letterTitle,
  signature = giftConfig.signature,
) {
  const data: Record<string, unknown> = {
    to: cleanText(name, SHARE_CONFIG.maxNameLength),
    m: mode,
    p: ids.slice(0, maxPhotos),
  };
  if (audioId) data.a = audioId;
  if (greeting !== giftConfig.greeting) data.w = cleanText(greeting, SHARE_CONFIG.maxGreetingLength);
  if (letter !== giftConfig.letter) data.l = cleanText(letter, SHARE_CONFIG.maxLetterLength);
  if (letterTitle !== giftConfig.letterTitle) data.h = cleanText(letterTitle, 120);
  if (signature !== giftConfig.signature) data.s = cleanText(signature, 120);
  if (theme !== giftConfig.theme) data.c = theme;
  const json = JSON.stringify(data);
  if (new TextEncoder().encode(json).length > SHARE_CONFIG.maxManifestBytes) throw new Error('Manifest chia sẻ quá lớn.');
  const blob = new Blob([json], {type: 'application/json'});
  const form = new FormData();
  form.append('file', blob, 'gift.json');
  form.append('upload_preset', cloudinaryUploadPreset);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/raw/upload`,
    {method: 'POST', body: form, signal},
  );
  if (!response.ok) throw new Error('Không tạo được manifest chia sẻ.');
  const {public_id: id} = await response.json();
  if (!validManifestId(id)) throw new Error('Cloudinary trả về manifest không hợp lệ.');
  return id;
}

function baseUrl() {
  return `${location.origin}${location.pathname}`;
}

function legacyLink(name: string, mode: PhotoEffectMode, ids: string[], audioId?: string) {
  const url = new URL(baseUrl());
  if (name !== giftConfig.recipient) url.searchParams.set('to', name);
  if (mode !== 'orbit') url.searchParams.set('m', mode);
  if (ids.length) url.searchParams.set('p', ids.join(','));
  if (audioId) url.searchParams.set('a', audioId);
  return url.toString();
}

function cleanText(value: string, max: number) {
  return value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function rateLimit(signature: string) {
  const now = Date.now();
  try {
    const history = JSON.parse(localStorage.getItem('christmas-share-times') ?? '[]').filter((value: unknown) => typeof value === 'number' && now - value < 60 * 60_000) as number[];
    const last = history.at(-1) ?? 0;
    const previousSignature = localStorage.getItem('christmas-share-signature');
    if (now - last < SHARE_CONFIG.shareCooldownMs && previousSignature !== signature) return false;
    if (history.length >= SHARE_CONFIG.maxSharesPerHour && previousSignature !== signature) return false;
    localStorage.setItem('christmas-share-times', JSON.stringify([...history, now]));
    localStorage.setItem('christmas-share-signature', signature);
    return true;
  } catch {
    return true;
  }
}

const isSupportedAudio = (file: File) => /^(audio\/(mpeg|mp4|ogg|webm)|video\/webm)$/.test(file.type) && file.size <= SHARE_CONFIG.maxAudioSizeBytes;

async function digestBlob(blob: Blob) {
  const bytes = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function giftLink(name: string, mode: PhotoEffectMode, ids: string[], signal: AbortSignal, audioId?: string, greeting?: string, letter?: string, theme?: Theme, letterTitle?: string, letterSignature?: string) {
  if (name === giftConfig.recipient && mode === 'orbit' && ids.length === 0 && !audioId && (!greeting || greeting === giftConfig.greeting) && (!letter || letter === giftConfig.letter) && (!theme || theme === giftConfig.theme) && (!letterTitle || letterTitle === giftConfig.letterTitle) && (!letterSignature || letterSignature === giftConfig.signature)) return baseUrl();
  const signature = JSON.stringify([name, mode, ids.slice(0, maxPhotos), audioId ?? '', greeting ?? '', letter ?? '', theme ?? '', letterTitle ?? '', letterSignature ?? '']);
  if (!rateLimit(signature)) throw new Error('Bạn có thể tạo link mới sau ít giây nữa.');
  try {
    const manifestId = await uploadManifest(name, mode, ids, signal, audioId, greeting, letter, theme, letterTitle, letterSignature);
    return `${baseUrl()}?g=${encodeURIComponent(manifestId)}`;
  } catch {
    signal.throwIfAborted();
    return legacyLink(name, mode, ids, audioId);
  }
}
