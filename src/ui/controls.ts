import {mountSoundtrack} from './soundtrack';
import {uploadAudio, uploadPhoto, giftLink} from '../gallery/share';
import {SHARE_CONFIG, giftConfig, type MemoryDefinition} from '../config';
import {memoryIndex, prepareMemory} from '../gallery/images';

import type {PhotoEffectMode} from '../gallery/sheet';

interface GiftActions {
  initialMode: PhotoEffectMode;
  audioId?: string;
  readonly entries: readonly MemoryDefinition[];
  showPhotos(): void;
  togglePhotoMode(): void;
  update(entries: MemoryDefinition[]): void;
  pause(paused: boolean): void;
}
export function mountGiftUI(panel: HTMLElement, actions: GiftActions) {
  const controller = new AbortController();
  let active = 0;
  let toastTimer: number | undefined;

  const root = document.createElement('div');
  root.className = 'gift-controls';
  root.innerHTML = `
    <div class="scene-hint"><span role="status"></span></div>
    <progress max="1" value="0" data-cycle="0" aria-label="Tiến độ thắp sáng cây thông"></progress>
    <p class="gift-status" role="status"></p>
    <div class="gift-actions" aria-label="Điều khiển trải nghiệm">
      <button type="button" data-sound aria-pressed="false">Nhạc: Tắt</button>
      <button type="button" data-effect>Hiệu ứng: Xoay quanh cây</button>
      <button type="button" data-edit aria-expanded="false" aria-controls="gift-gallery">Chỉnh sửa</button>
    </div>
    <section id="gift-gallery" aria-label="Chỉnh sửa" hidden>
      <div class="gallery-heading">
        <div>
          <p class="eyebrow">Không gian kỷ niệm</p>
          <h2>Chỉnh sửa</h2>
        </div>
        <button type="button" data-gallery-header-close aria-label="Đóng chỉnh sửa">Đóng</button>
      </div>
      <div class="album-tools">
        <button type="button" data-upload>+ Thêm ảnh</button>
        <input type="file" accept="image/*" multiple hidden>
        <button type="button" data-clear-demos>Xóa ảnh mẫu</button>
        <button type="button" data-share title="Tải ảnh và nhạc đã chọn lên Cloudinary và tạo liên kết">Chia sẻ link</button>
      </div>
      <div class="share-result" hidden>
        <p data-share-status role="status"></p>
        <div data-share-output hidden><input aria-label="Link đã tạo" readonly><button type="button" data-copy>Sao chép</button></div>
      </div>
      <section class="soundtrack" aria-label="Nhạc nền">
        <h3>Nhạc nền</h3>
        <div class="track-row"><span data-track-name></span><button type="button" data-track-reset aria-label="Xóa nhạc đã thêm" hidden>×</button></div>
        <div class="album-tools">
          <button type="button" data-track-pick>Chọn nhạc (≤ 5 MB)</button>
          <input type="file" data-track-input accept="audio/mpeg,audio/mp4,audio/ogg,audio/webm,.mp3,.m4a,.ogg,.webm" hidden>
        </div>
        <audio loop preload="none"></audio>
      </section>
      <p class="album-count" role="status"></p>
      <div data-memories></div>
    </section>
    <dialog class="photo-zoom" aria-label="Ảnh phóng to" tabindex="-1"><img alt=""></dialog>
  `;
  panel.append(root);

  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const sound = q<HTMLButtonElement>('[data-sound]');
  const upload = q<HTMLButtonElement>('[data-upload]');
  const edit = q<HTMLButtonElement>('[data-edit]');
  const gallery = q<HTMLElement>('#gift-gallery');
  const list = q<HTMLElement>('[data-memories]');
  const dialog = q<HTMLDialogElement>('dialog');
  const image = q<HTMLImageElement>('.photo-zoom img');
  const progress = q<HTMLProgressElement>('progress');
  const status = q<HTMLElement>('.gift-status');
  const hint = q<HTMLElement>('.scene-hint span');
  const clearDemos = q<HTMLButtonElement>('[data-clear-demos]');
  const picker = q<HTMLInputElement>('input[accept="image/*"]');
  let opener: HTMLElement = edit;

  function showStatus(message: string) {
    window.clearTimeout(toastTimer);
    status.textContent = message;
    status.classList.toggle('is-visible', Boolean(message));
    if (message) {
      toastTimer = window.setTimeout(() => {
        status.classList.remove('is-visible');
      }, 2500);
    }
  }

  const soundtrack = mountSoundtrack(root, sound, actions.audioId, showStatus);

  function show(index: number) {
    active = index;
    const memory = actions.entries[index];
    if (!memory) return;
    image.src = memory.imageUrl;
    image.alt = memory.title;
  }

  let zoomAnimation: Animation | undefined;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function open(index: number, source: HTMLElement = edit) {
    opener = source;
    show(index);
    actions.pause(true);
    if (dialog.open) return;
    dialog.showModal();
    if (!reducedMotion.matches) {
      zoomAnimation = image.animate([
        {transform: 'scale(.65)', opacity: 0}, {transform: 'scale(1)', opacity: 1},
      ], {duration: 320, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both'});
    }
  }

  function render() {
    const entries = actions.entries;
    list.replaceChildren();
    clearDemos.disabled = !entries.some(memory => memory.isDefault);
    q('.album-count').textContent = entries.length ? `${entries.length} / ${SHARE_CONFIG.maxPhotos} ảnh` : 'Album trống · Thêm ảnh để bắt đầu.';
    entries.forEach((memory, index) => {
      const row = document.createElement('div');
      row.className = 'album-row';
      row.innerHTML = `<img width="44" height="44" alt=""><button class="album-preview" aria-haspopup="dialog"><strong></strong><small></small></button><button data-modify>Sửa</button><button data-remove>Xóa</button>`;
      const thumb = row.querySelector('img')!;
      thumb.loading = 'lazy';
      thumb.src = memory.imageUrl;
      const preview = row.querySelector<HTMLButtonElement>('.album-preview')!;
      preview.querySelector('strong')!.textContent = memory.title;
      preview.querySelector('small')!.textContent = [memory.date,memory.caption].join(' · ');
      preview.title = memory.title;
      preview.onclick = () => open(index, preview);
      row.querySelector<HTMLButtonElement>('[data-modify]')!.onclick = () => {
        const form = document.createElement('form');
        form.className = 'album-form';
        for (const [key,label] of [['title','Tiêu đề'],['caption','Chú thích'],['date','Ngày']] as const) {
          const input = document.createElement('input');
          input.name = key;
          input.setAttribute('aria-label', label);
          input.placeholder = label;
          input.value = memory[key];
          input.required = key === 'title';
          form.append(input);
        }
        const save = document.createElement('button'); save.textContent = 'Lưu';
        const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Hủy';
        cancel.onclick = render;
        form.append(save,cancel);
        form.onsubmit = event => {
          event.preventDefault();
          const data = new FormData(form);
          const text = (key: string) => String(data.get(key)).trim();
          actions.update(actions.entries.map(item => item.id === memory.id
            ? {...item, title: text('title'), caption: text('caption'), date: text('date')} : item));
        };
        row.replaceWith(form);
        form.querySelector('input')!.focus();
      };
      row.querySelector<HTMLButtonElement>('[data-remove]')!.onclick = () => {
        actions.update(actions.entries.filter(item => item.id !== memory.id));
        if (memory.imageUrl.startsWith('blob:')) URL.revokeObjectURL(memory.imageUrl);
      };
      list.append(row);
    });
  }

  function setEditor(open: boolean) {
    gallery.hidden = !open;
    edit.setAttribute('aria-expanded',String(open));
  }
  const effect = q<HTMLButtonElement>('[data-effect]');
  effect.onclick = actions.togglePhotoMode;
  let currentMode = actions.initialMode;
  function setPhotoControls(active: boolean, mode: PhotoEffectMode) {
    currentMode = mode;
    effect.textContent = mode === 'orbit' ? 'Hiệu ứng: Xoay quanh cây' : 'Hiệu ứng: Ảnh rơi';
    hint.textContent = active ? 'Chạm ảnh để xem lớn · Chạm cây lần nữa để ẩn ảnh' : 'Kéo để xoay · Chạm cây để hiện ảnh kỷ niệm';
  }
  clearDemos.onclick = () => actions.update(actions.entries.filter(item => !item.isDefault));
  edit.onclick = () => setEditor(Boolean(gallery.hidden));
  q<HTMLButtonElement>('[data-gallery-header-close]').onclick = () => { setEditor(false); edit.focus(); };
  upload.onclick = () => picker.click();
  const shareButton = q<HTMLButtonElement>('[data-share]');
  const icon = document.querySelector<HTMLButtonElement>('[data-share-icon]')!;
  const result = q<HTMLElement>('.share-result');
  const output = q<HTMLElement>('[data-share-output]');
  const link = q<HTMLInputElement>('[aria-label="Link đã tạo"]');
  const note = q<HTMLElement>('[data-share-status]');
  async function copy() {
    try { await navigator.clipboard.writeText(link.value); note.textContent = 'Đã sao chép link.'; }
    catch { note.textContent = 'Link đã sẵn sàng. Chạm Sao chép hoặc chọn link để sao chép.'; link.select(); }
  }
  q<HTMLButtonElement>('[data-copy]').onclick = copy;
  async function share() {
    if (shareButton.disabled) return;
    setEditor(true);
    gallery.scrollTop = 0;
    shareButton.disabled = icon.disabled = true;
    result.hidden = false; output.hidden = true;
    const entries = actions.entries.filter(m => !m.isDefault);
    const name = document.querySelector('[data-recipient-name]')!.textContent || giftConfig.recipient;
    const mode = currentMode, ids:string[] = [];
    const pending = entries.filter(m => !m.cloudinaryId).length;
    const track = soundtrack.current();
    let sent = 0;
    try {
      for (const entry of entries) {
        let id = entry.cloudinaryId;
        if (!id) {
          note.textContent = `Đang tải ảnh lên… (${++sent}/${pending})`;
          id = await uploadPhoto(entry,controller.signal);
          actions.update(actions.entries.map(m => m.id === entry.id ? {...m, cloudinaryId:id} : m));
        }
        ids.push(id);
      }
      if (track.file && !track.id) {
        note.textContent = 'Đang tải nhạc lên…';
        track.id = await uploadAudio(track.file, controller.signal);
      }
      note.textContent = 'Đang tạo link…';
      link.value = await giftLink(name, mode, ids, controller.signal, track.id);
      output.hidden = false;
      await copy();
    } catch {
      note.textContent = 'Chưa thể chia sẻ. Kiểm tra kết nối rồi thử lại; ảnh vẫn ở trong album.';
    } finally { shareButton.disabled = icon.disabled = false; }
  }
  shareButton.onclick = share;
  icon.addEventListener('click', share, {signal:controller.signal});
  function closeZoom() {
    if (!zoomAnimation || reducedMotion.matches) { dialog.close(); return; }
    if (zoomAnimation.playbackRate < 0) return;
    zoomAnimation.onfinish = () => dialog.close();
    zoomAnimation.reverse();
  }
  dialog.onclick = closeZoom;
  dialog.oncancel = event => { event.preventDefault(); closeZoom(); };
  const move = (offset: number) => show(memoryIndex(active, offset, actions.entries.length));
  dialog.onclose = () => {
    zoomAnimation?.cancel();
    zoomAnimation = undefined;
    actions.pause(false);
    opener.focus();
  };
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  picker.onchange = async () => {
    const files = [...(picker.files ?? [])];
    picker.value = '';
    upload.disabled = true;
    let added = 0;
    let full = false;
    for (const file of files) {
      if (actions.entries.length >= SHARE_CONFIG.maxPhotos) { full = true; break; }
      try {
        const item = await prepareMemory(file);
        if (controller.signal.aborted) {
          URL.revokeObjectURL(item.imageUrl);
          return;
        }
        if (!added) actions.showPhotos();
        actions.update([...actions.entries, item]);
        added++;
      } catch {
        // The batch summary below is intentionally quiet and non-blocking.
      }
    }
    if (controller.signal.aborted) return;
    upload.disabled = false;
    if (full) { showStatus(`Tối đa ${SHARE_CONFIG.maxPhotos} ảnh kỷ niệm.`); return; }
    showStatus([
      added ? `Đã thêm ${added} ảnh trong phiên này.` : '',
      files.length > added ? `Không mở được ${files.length - added} tệp.` : '',
    ].filter(Boolean).join(' '));
  };

  render();
  setPhotoControls(false, actions.initialMode);

  return {
    setProgress(value: number) {
      progress.value = value;
      progress.hidden = value >= 1;
    },
    setCycle(cycle: number) {
      progress.dataset.cycle = String(cycle);
    },
    render,
    setPhotoControls,
    open,
    dispose() {
      controller.abort();
      zoomAnimation?.cancel();
      window.clearTimeout(toastTimer);
      soundtrack.dispose();
      actions.entries
        .filter((memory) => memory.imageUrl.startsWith('blob:'))
        .forEach((memory) => URL.revokeObjectURL(memory.imageUrl));
      root.remove();
    },
  };
}
