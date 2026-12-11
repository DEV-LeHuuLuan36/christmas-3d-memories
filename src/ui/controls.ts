import {giftConfig, memories, type MemoryDefinition} from '../config';
import {memoryIndex, prepareMemory} from '../gallery/images';

interface GiftActions {
  replay(): void;
  activateRain(): void;
  effects(enabled: boolean): void;
  update(entries: MemoryDefinition[]): void;
  pause(paused: boolean): void;
}
export function mountGiftUI(panel: HTMLElement, actions: GiftActions) {
  const controller = new AbortController();
  const options = {signal: controller.signal};
  const entries = memories.map(item => ({...item}));
  const demoIds = new Set(memories.map(memory => memory.id));
  let active = 0;
  let effectsEnabled = true;
  let toastTimer: number | undefined;

  const root = document.createElement('div');
  root.className = 'gift-controls';
  root.innerHTML = `
    <div class="scene-hint"><span role="status"></span></div>
    <progress max="1" value="0" data-cycle="0" aria-label="Tiến độ thắp sáng cây thông"></progress>
    <p class="gift-status" role="status"></p>
    <div class="gift-actions" aria-label="Điều khiển trải nghiệm">
      <button type="button" data-effect aria-pressed="true">Hiệu ứng: Bật</button>
      <button type="button" data-sound aria-pressed="false">Nhạc: Tắt</button>
      <button type="button" data-upload>Thêm ảnh</button>
      <button type="button" data-edit aria-expanded="false" aria-controls="gift-gallery">Chỉnh sửa album</button>
      <input type="file" accept="image/*" multiple hidden>
    </div>
    <section id="gift-gallery" aria-label="Chỉnh sửa album" hidden>
      <div class="gallery-heading">
        <div>
          <p class="eyebrow">Không gian kỷ niệm</p>
          <h2>Chỉnh sửa album</h2>
        </div>
        <button type="button" data-gallery-header-close aria-label="Đóng chỉnh sửa album">Đóng</button>
      </div>
      <p class="album-count" role="status"></p>
      <button type="button" data-clear-demos>Xóa ảnh mẫu</button>
      <div data-memories></div>
    </section>
    <dialog aria-labelledby="memory-title" aria-describedby="memory-caption">
      <div class="lightbox-actions">
        <button type="button" data-close>Đóng ảnh</button>
      </div>
      <div class="memory-image"><img alt=""><span hidden>Không tải được ảnh.</span></div>
      <p class="memory-date"></p>
      <h2 id="memory-title"></h2>
      <p id="memory-caption"></p>
      <div class="gift-actions">
        <button type="button" data-prev>Ảnh trước</button>
        <button type="button" data-next>Ảnh sau</button>
      </div>
    </dialog>
  `;
  panel.append(root);

  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const effect = q<HTMLButtonElement>('[data-effect]');
  const sound = q<HTMLButtonElement>('[data-sound]');
  const upload = q<HTMLButtonElement>('[data-upload]');
  const edit = q<HTMLButtonElement>('[data-edit]');
  const gallery = q<HTMLElement>('#gift-gallery');
  const list = q<HTMLElement>('[data-memories]');
  const dialog = q<HTMLDialogElement>('dialog');
  const image = q<HTMLImageElement>('.memory-image img');
  const progress = q<HTMLProgressElement>('progress');
  const status = q<HTMLElement>('.gift-status');
  const hint = q<HTMLElement>('.scene-hint span');
  const clearDemos = q<HTMLButtonElement>('[data-clear-demos]');
  const picker = q<HTMLInputElement>('input');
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

  function show(index: number) {
    active = index;
    const memory = entries[index];
    if (!memory) return;
    image.hidden = false;
    q('.memory-image span').hidden = true;
    image.src = memory.imageUrl;
    image.alt = memory.title;
    q('.memory-date').textContent = memory.date;
    q('#memory-title').textContent = memory.title;
    q('#memory-caption').textContent = memory.caption;
  }

  function open(index: number, source: HTMLElement = edit) {
    opener = source;
    show(index);
    actions.pause(true);
    if (!dialog.open) dialog.showModal();
  }

  function render() {
    list.replaceChildren();
    clearDemos.disabled = !entries.some(memory => demoIds.has(memory.id));
    q('.album-count').textContent = entries.length ? `${entries.length} ảnh` : 'Album trống · Thêm ảnh để bắt đầu.';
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
          for (const key of ['title','caption','date'] as const) memory[key] = String(data.get(key)).trim();
          render();
        };
        row.replaceWith(form);
        form.querySelector('input')!.focus();
      };
      row.querySelector<HTMLButtonElement>('[data-remove]')!.onclick = () => {
        entries.splice(index,1);
        actions.update(entries);
        render();
        if (memory.imageUrl.startsWith('blob:')) URL.revokeObjectURL(memory.imageUrl);
      };
      list.append(row);
    });
  }

  function setEditor(open: boolean) {
    gallery.hidden = !open;
    edit.setAttribute('aria-expanded',String(open));
  }
  function setRainHint(active: boolean) {
    hint.textContent = active ? 'Chạm ảnh để xem lớn · Chạm cây lần nữa để ẩn ảnh' : 'Kéo để xoay · Chạm cây để thả ảnh kỷ niệm';
  }
  clearDemos.onclick = () => {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (demoIds.has(entries[i].id)) entries.splice(i, 1);
    }
    actions.update(entries);
    render();
  };

  effect.onclick = () => {
    effectsEnabled = !effectsEnabled;
    effect.setAttribute('aria-pressed', String(effectsEnabled));
    effect.textContent = effectsEnabled ? 'Hiệu ứng: Bật' : 'Hiệu ứng: Tắt';
    actions.effects(effectsEnabled);
    showStatus(effectsEnabled
      ? 'Hiệu ứng chuyển động đã bật lại.'
      : 'Hiệu ứng chuyển động đã tạm dừng.');
  };
  edit.onclick = () => setEditor(Boolean(gallery.hidden));
  q<HTMLButtonElement>('[data-gallery-header-close]').onclick = () => { setEditor(false); edit.focus(); };
  upload.onclick = () => picker.click();
  q<HTMLButtonElement>('[data-close]').onclick = () => dialog.close();
  const move = (offset: number) => show(memoryIndex(active, offset, entries.length));
  q<HTMLButtonElement>('[data-prev]').onclick = () => move(-1);
  q<HTMLButtonElement>('[data-next]').onclick = () => move(1);
  dialog.onclose = () => {
    actions.pause(false);
    opener.focus();
  };
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  const audio = giftConfig.audioUrl ? new Audio(giftConfig.audioUrl) : null;
  if (audio) {
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0.65;
    const sync = () => {
      const playing = !audio.paused;
      sound.setAttribute('aria-pressed', String(playing));
      sound.textContent = playing ? 'Nhạc: Bật' : 'Nhạc: Tắt';
    };
    audio.onpause = audio.onplay = sync;
    sound.onclick = async () => {
      try {
        if (audio.paused) await audio.play();
        else audio.pause();
      } catch {
        showStatus('Chưa có tệp nhạc hoặc trình duyệt đang chặn phát nhạc.');
      }
      sync();
    };
  } else {
    sound.onclick = () => {
      sound.setAttribute('aria-pressed', 'false');
      showStatus('Chưa cấu hình nhạc nền trong src/config.ts.');
    };
  }

  picker.onchange = async () => {
    const files = [...(picker.files ?? [])];
    picker.value = '';
    upload.disabled = true;
    let added = 0;
    for (const file of files) {
      try {
        const item = await prepareMemory(file);
        if (controller.signal.aborted) {
          URL.revokeObjectURL(item.imageUrl);
          return;
        }
        entries.push(item);
        added++;
      } catch {
        // The batch summary below is intentionally quiet and non-blocking.
      }
    }
    if (controller.signal.aborted) return;
    upload.disabled = false;
    showStatus([
      added ? `Đã thêm ${added} ảnh trong phiên này.` : '',
      files.length > added ? `Không mở được ${files.length - added} tệp.` : '',
    ].filter(Boolean).join(' '));
    if (added) {
      render();
      setEditor(false);
      actions.activateRain();
      actions.update(entries);
    }
  };

  image.addEventListener('error', () => {
    image.hidden = true;
    q('.memory-image span').hidden = false;
  }, options);

  render();
  setRainHint(false);

  return {
    setProgress(value: number) {
      progress.value = value;
      progress.hidden = value >= 1;
    },
    setCycle(cycle: number) {
      progress.dataset.cycle = String(cycle);
    },
    setRainHint,
    open,
    dispose() {
      controller.abort();
      window.clearTimeout(toastTimer);
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      entries
        .filter((memory) => memory.imageUrl.startsWith('blob:'))
        .forEach((memory) => URL.revokeObjectURL(memory.imageUrl));
      root.remove();
    },
  };
}
