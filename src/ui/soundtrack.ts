import {giftConfig, SHARE_CONFIG} from '../config';
import {sharedAudioUrl} from '../gallery/share';

type Track = {name: string; src?: string; file?: File; id?: string};
const types: Record<string, string[]> = {
  mp3: ['audio/mpeg', 'audio/mp3'], m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  ogg: ['audio/ogg', 'application/ogg'], webm: ['audio/webm', 'video/webm'],
};
const defaultTrack = (): Track => ({name: 'Nhạc Giáng sinh mặc định', src: giftConfig.audioUrl});

export function mountSoundtrack(root: HTMLElement, sound: HTMLButtonElement, id: string | undefined, notify: (text:string)=>void) {
  const audio = root.querySelector('audio')!;
  const label = root.querySelector<HTMLElement>('[data-track-name]')!;
  const input = root.querySelector<HTMLInputElement>('[data-track-input]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-track-reset]')!;
  const pick = root.querySelector<HTMLButtonElement>('[data-track-pick]')!;
  let track: Track = defaultTrack();
  let revision = 0;
  audio.volume = .65;

  function sync() {
    sound.textContent = audio.paused ? 'Nhạc: Tắt' : 'Nhạc: Bật';
    sound.setAttribute('aria-pressed', String(!audio.paused));
  }
  async function play() {
    const selected = track;
    try { await audio.play(); } catch (error) {
      if (track === selected && !(error instanceof DOMException && error.name === 'AbortError'))
        notify('Không phát được nhạc. Hãy bật Nhạc hoặc chọn tệp khác.');
    }
    sync();
  }
  function select(next: Track, start: boolean) {
    const old = track;
    audio.pause(); track = next;
    if (next.src) audio.src = next.src;
    else audio.removeAttribute('src');
    audio.load();
    if (old.file && old.src) URL.revokeObjectURL(old.src);
    label.title = label.textContent = next.name;
    const custom = Boolean(next.file || next.id);
    reset.hidden = !custom;
    pick.hidden = input.disabled = custom;
    sound.disabled = !next.src;
    sync();
    if (start && next.src) void play();
  }
  audio.onplay = audio.onpause = sync;
  sound.onclick = () => { if (audio.paused) void play(); else audio.pause(); };
  pick.onclick = () => input.click();
  reset.onclick = () => { revision++; select(defaultTrack(), true); pick.focus(); };
  input.onchange = async () => {
    const file = input.files?.[0]; input.value = '';
    const request = ++revision;
    if (!file || input.disabled) return;
    if (file.size > SHARE_CONFIG.maxAudioSizeBytes) {
      notify('Tệp nhạc vượt quá 5 MB. Vui lòng chọn tệp nhẹ hơn.'); return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowed = Object.hasOwn(types, extension) && (!file.type || types[extension].includes(file.type));
    const invalid = 'Không hỗ trợ định dạng này. Hãy chọn MP3, M4A, OGG hoặc WebM âm thanh.';
    if (!allowed || !file.size) { notify(invalid); return; }
    // WebM can be audio or video even when the OS assigns the same MIME type.
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video'); probe.preload = 'metadata';
    const valid = await new Promise<boolean>(resolve => {
      probe.onloadedmetadata = () => resolve(!probe.videoWidth && !probe.videoHeight);
      probe.onerror = () => resolve(false);
      probe.src = url;
    });
    probe.onerror = probe.onloadedmetadata = null; probe.removeAttribute('src'); probe.load();
    if (revision !== request || !valid) {
      URL.revokeObjectURL(url); if (revision === request) notify(invalid); return;
    }
    select({name:file.name, src:url, file}, true);
  };
  select(id ? {name:id.split('/').pop()!, src:sharedAudioUrl(id), id} : defaultTrack(), false);
  return {current: () => track, play, dispose() {
    revision++; audio.pause(); audio.removeAttribute('src'); audio.load();
    if (track.file && track.src) URL.revokeObjectURL(track.src);
  }};
}
