import {giftConfig, memories, SHARE_CONFIG, type MemoryDefinition} from '../config';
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
}

export interface GiftState {
  mode: PhotoEffectMode;
  entries: MemoryDefinition[];
  visible: boolean;
  recipient?: string;
  audioId?: string;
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
  };
}

export async function uploadPhoto(memory: MemoryDefinition, signal: AbortSignal) {
  if (!memory.imageUrl.startsWith('blob:')) throw new Error('Ảnh không có trên máy.');
  const local = await fetch(memory.imageUrl, {signal});
  const blob = await local.blob();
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
  return id;
}

export function sharedAudioUrl(id: string) {
  return `https://res.cloudinary.com/${cloud}/video/upload/f_mp3,q_auto:eco/${id}`;
}

export async function uploadAudio(file: File, signal: AbortSignal): Promise<string> {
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
) {
  const blob = new Blob([JSON.stringify({to: name, m: mode, p: ids, a: audioId})], {type: 'application/json'});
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

export async function giftLink(name: string, mode: PhotoEffectMode, ids: string[], signal: AbortSignal, audioId?: string) {
  if (name === giftConfig.recipient && mode === 'orbit' && ids.length === 0 && !audioId) return baseUrl();
  try {
    const manifestId = await uploadManifest(name, mode, ids, signal, audioId);
    return `${baseUrl()}?g=${encodeURIComponent(manifestId)}`;
  } catch {
    signal.throwIfAborted();
    return legacyLink(name, mode, ids, audioId);
  }
}
