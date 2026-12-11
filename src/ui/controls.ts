import {giftConfig, memories, type MemoryDefinition} from '../config';
import {memoryIndex, prepareMemory} from '../gallery/images';

interface GiftActions {
  replay(): void;
  mode(open: boolean): void;
  effects(enabled: boolean): void;
  update(entries: MemoryDefinition[], page: number): void;
}
export function mountGiftUI(panel: HTMLElement, actions: GiftActions) {
  const controller = new AbortController();
  const options = {signal: controller.signal};
  const entries = [...memories];
  let active = 0;
  let page = 0;
  let effectsEnabled = true;
  let toastTimer: number | undefined;

  const root = document.createElement('div');
  root.className = 'gift-controls';
  root.innerHTML = `
    <p class="scene-hint" role="status"></p>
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
      <div class="paging" hidden>
        <button type="button" data-back aria-label="Trang trước">←</button>
        <span></span>
        <button type="button" data-forward aria-label="Trang sau">→</button>
      </div>
      <div data-memories></div>
    </section>
    <dialog aria-labelledby="memory-title" aria-describedby="memory-caption">
      <div class="lightbox-actions">
        <button type="button" data-gallery-close aria-label="Đóng album và trở về cây">Đóng album</button>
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
  const hint = q<HTMLElement>('.scene-hint');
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
    if (!dialog.open) dialog.show();
    root.classList.add('lightbox-open');
  }

  function render() {
    list.replaceChildren();
    entries.forEach((memory, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      button.innerHTML = `<span>${memory.date}</span>${memory.title}`;
      button.onclick = () => open(index, button);
      list.append(button);
    });
  }

  function changePage(nextPage: number) {
    const count = Math.max(1, Math.ceil(entries.length / 8));
    page = memoryIndex(nextPage, 0, count);
    const paging = q<HTMLElement>('.paging');
    paging.hidden = count < 2;
    q('.paging span').textContent = `${page + 1} / ${count}`;
    render();
    actions.update(entries, page);
  }

  function setMode(openGallery: boolean) {
    gallery.hidden = !openGallery;
    edit.setAttribute('aria-expanded', String(openGallery));
    hint.textContent = openGallery
      ? 'Chọn một khung ảnh để đọc kỷ niệm.'
      : 'Kéo để xoay · Chạm cây để mở album';
  }

  function showEditor() {
    setMode(true);
    actions.mode(true);
  }

  effect.onclick = () => {
    effectsEnabled = !effectsEnabled;
    effect.setAttribute('aria-pressed', String(effectsEnabled));
    effect.textContent = effectsEnabled ? 'Hiệu ứng: Bật' : 'Hiệu ứng: Tắt';
    actions.effects(effectsEnabled);
    showStatus(effectsEnabled
      ? 'Hiệu ứng chuyển động đã bật lại.'
      : 'Hiệu ứng chuyển động đã tạm dừng.');
  };
  edit.onclick = showEditor;
  const closeGallery = () => {
    if (dialog.open) dialog.close();
    setMode(false);
    actions.mode(false);
  };
  q<HTMLButtonElement>('[data-gallery-header-close]').onclick = closeGallery;
  q<HTMLButtonElement>('[data-gallery-close]').onclick = closeGallery;
  q<HTMLButtonElement>('[data-back]').onclick = () => changePage(page - 1);
  q<HTMLButtonElement>('[data-forward]').onclick = () => changePage(page + 1);
  upload.onclick = () => picker.click();
  q<HTMLButtonElement>('[data-close]').onclick = () => dialog.close();
  const move = (offset: number) => show(memoryIndex(active, offset, entries.length));
  q<HTMLButtonElement>('[data-prev]').onclick = () => move(-1);
  q<HTMLButtonElement>('[data-next]').onclick = () => move(1);
  dialog.onclose = () => {
    root.classList.remove('lightbox-open');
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
      showEditor();
      changePage(Math.floor((entries.length - 1) / 8));
    }
  };

  image.addEventListener('error', () => {
    image.hidden = true;
    q('.memory-image span').hidden = false;
  }, options);

  render();
  setMode(false);
  changePage(0);

  return {
    setProgress(value: number) {
      progress.value = value;
      progress.hidden = value >= 1;
    },
    setCycle(cycle: number) {
      progress.dataset.cycle = String(cycle);
    },
    setMode,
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
