import {memories, SHARE_CONFIG, type MemoryDefinition} from '../config';
import type {PhotoEffectMode} from './sheet';

const {cloudinaryCloudName: cloud, cloudinaryUploadPreset, maxPhotos} = SHARE_CONFIG;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_/-]+$/.test(id);

export function readGift(params: URLSearchParams) {
  const mode: PhotoEffectMode = params.get('m') === 'fall' ? 'fall' : 'orbit';
  const ids = [...new Set((params.get('p') ?? '').split(',').filter(validId))].slice(0,maxPhotos);
  const shared: MemoryDefinition[] = ids.map((id,i) => ({
    id: `shared:${id}`, cloudinaryId:id, isDefault:false, title:`Kỷ niệm ${i+1}`, date:'', caption:'',
    imageUrl:`https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,w_900/${id}`,
  }));
  return {mode, entries: shared.length ? shared : memories.slice(0,maxPhotos), visible: shared.length > 0};
}

export async function uploadPhoto(memory:MemoryDefinition, signal:AbortSignal) {
  if (!memory.imageUrl.startsWith('blob:')) throw new Error('Ảnh không có trên máy.');
  const local = await fetch(memory.imageUrl,{signal});
  const blob = await local.blob(); // Already resized and compressed locally by prepareMemory.
  const form = new FormData();
  form.append('file', blob, blob.type === 'image/webp' ? 'memory.webp' : 'memory.jpg');
  form.append('upload_preset',cloudinaryUploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`,{method:'POST',body:form,signal});
  if (!response.ok) throw new Error('Không tải được ảnh lên Cloudinary.');
  const {public_id:id} = await response.json();
  if (!validId(id)) throw new Error('Cloudinary trả về mã ảnh không hợp lệ.');
  return id;
}

export async function giftLink(name:string, mode:PhotoEffectMode, ids:string[], signal:AbortSignal) {
  const full = `${location.origin}${location.pathname}?to=${encodeURIComponent(name)}&m=${mode}` + (ids.length ? `&p=${ids.join(',')}` : '');
  try {
    const res = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(full)}`,{
      signal:AbortSignal.any([signal,AbortSignal.timeout(4000)]), referrerPolicy:'no-referrer', credentials:'omit',
    });
    if (res.ok) {
      const short = (await res.text()).trim();
      if (/^https:\/\/tinyurl\.com\/[a-zA-Z0-9_-]+$/.test(short)) return short;
    }
  } catch { /* Shortening is optional. */ }
  signal.throwIfAborted();
  return full;
}
