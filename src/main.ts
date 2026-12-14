import {readGift} from './gallery/share';
import {giftConfig, SHARE_CONFIG, type Theme} from './config';
import {mountExperience} from './scene/experience';
import {mountGiftUI} from './ui/controls';
import {mountRecipient} from './ui/recipient';
import './styles.css';

function storedGreeting(fallback: string, shared: boolean) {
  if (shared) return fallback;
  try { return localStorage.getItem('christmas-greeting')?.trim() || fallback; }
  catch { return fallback; }
}

async function start() {
  document.title = giftConfig.title;
  document.querySelector('#gift-title')!.textContent = giftConfig.title;
  const gift = await readGift(new URLSearchParams(location.search));
  let recipient = gift.recipient || giftConfig.recipient;
  let greeting = storedGreeting(gift.greeting, gift.shared);
  let letterTitle = gift.letterTitle;
  let letter = gift.letter;
  let signature = gift.signature;
  let theme: Theme = gift.theme;
  document.documentElement.dataset.theme = theme;

  const recipientForm = document.querySelector<HTMLFormElement>('.recipient-line')!;
  const disposeRecipient = mountRecipient(recipientForm, giftConfig.recipient, gift.recipient);
  const recipientName = () => recipientForm.querySelector<HTMLElement>('[data-recipient-name]')?.textContent?.trim() || recipient;
  const greetingText = document.querySelector<HTMLElement>('#greeting')!;
  const greetingInput = document.querySelector<HTMLInputElement>('[data-greeting-input]')!;
  const greetingEdit = document.querySelector<HTMLButtonElement>('[data-greeting-edit]')!;
  const greetingSave = document.querySelector<HTMLButtonElement>('[data-greeting-save]')!;
  greetingText.textContent = greeting;
  function editGreeting(active: boolean) {
    greetingText.hidden = greetingEdit.hidden = active;
    greetingInput.hidden = greetingSave.hidden = !active;
    if (active) { greetingInput.value = greeting; greetingInput.focus(); greetingInput.select(); }
    else greetingEdit.focus();
  }
  function saveGreeting() {
    greeting = greetingInput.value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, SHARE_CONFIG.maxGreetingLength) || giftConfig.greeting;
    greetingText.textContent = greeting;
    try { localStorage.setItem('christmas-greeting', greeting); } catch { /* Storage is optional. */ }
    editGreeting(false);
  }
  greetingEdit.onclick = () => editGreeting(true);
  greetingSave.onclick = saveGreeting;
  greetingInput.onkeydown = event => {
    if (event.key === 'Escape') editGreeting(false);
    else if (event.key === 'Enter') { event.preventDefault(); saveGreeting(); }
  };

  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const panel = document.querySelector<HTMLElement>('.glass-panel')!;
  let scene: ReturnType<typeof mountExperience>;
  let album = gift.entries;
  const ui = mountGiftUI(panel, {
    initialMode: gift.mode,
    audioId: gift.audioId,
    get entries() { return album; },
    get recipient() { return recipientName(); },
    get greeting() { return greeting; },
    get letterTitle() { return letterTitle; },
    get letter() { return letter; },
    get signature() { return signature; },
    get theme() { return theme; },
    showPhotos: () => scene?.setPhotosVisible(true),
    togglePhotoMode: () => scene?.togglePhotoMode(),
    setLetterTitle(value) { letterTitle = value.normalize('NFC').slice(0, 120); },
    setLetter(value) { letter = value.normalize('NFC').slice(0, SHARE_CONFIG.maxLetterLength); },
    setSignature(value) { signature = value.normalize('NFC').slice(0, 120); },
    setTheme(value) { theme = value; document.documentElement.dataset.theme = value; scene?.setTheme(value); },
    openLetter: () => ui.openLetter(),
    celebrate: () => scene?.celebrate(),
    saveCard: () => scene?.saveCard({recipient: recipientName(), greeting, title: giftConfig.title, letterTitle, signature}),
    update(items) {
      album = items.slice(0, SHARE_CONFIG.maxPhotos);
      scene?.setMemories(album);
      ui.render();
    },
    pause: paused => scene?.pauseRain(paused),
  });
  scene = mountExperience(
    canvas, album,
    (index) => ui.open(index),
    (active, mode) => ui.setPhotoControls(active, mode),
    (value) => ui.setProgress(value),
    (cycle) => ui.setCycle(cycle),
    gift.mode,
    () => scene?.magicStar(),
  );
  scene?.setTheme(theme);
  if (gift.visible) scene?.setPhotosVisible(true);

  const cinemaToggle = document.querySelector<HTMLButtonElement>('[data-cinema-toggle]')!;
  let cinemaActive = false;
  const setCinema = (active: boolean) => {
    cinemaActive = active;
    if (active) {
      const gallery = document.querySelector<HTMLElement>('#gift-gallery');
      if (gallery && !gallery.hidden) document.querySelector<HTMLButtonElement>('[data-gallery-header-close]')?.click();
      document.documentElement.dataset.cinema = 'true';
    } else {
      delete document.documentElement.dataset.cinema;
    }
    cinemaToggle.setAttribute('aria-label', active ? 'Hiện giao diện' : 'Ẩn giao diện');
    cinemaToggle.setAttribute('title', active ? 'Hiện giao diện' : 'Ẩn giao diện');
    cinemaToggle.setAttribute('aria-pressed', String(active));
  };
  const toggleCinema = () => setCinema(!cinemaActive);
  const isTextEntry = (target: EventTarget | null) => {
    const element = target instanceof HTMLElement ? target : null;
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement || element?.isContentEditable === true;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (isTextEntry(event.target)) return;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'h') {
      if (cinemaActive) { event.preventDefault(); setCinema(false); }
    }
  };
  const onCanvasDoubleClick = (event: MouseEvent) => {
    const gallery = document.querySelector<HTMLElement>('#gift-gallery');
    const letter = document.querySelector<HTMLElement>('[data-letter-modal]');
    const zoom = document.querySelector<HTMLDialogElement>('.photo-zoom');
    const opening = document.querySelector<HTMLElement>('[data-gift-opening]');
    if (gallery && !gallery.hidden || letter && !letter.hidden || zoom?.open || opening && !opening.hidden) return;
    if (scene?.isBlankAt(event.clientX, event.clientY)) toggleCinema();
  };
  cinemaToggle.onclick = toggleCinema;
  document.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('dblclick', onCanvasDoubleClick);

  const opening = document.querySelector<HTMLElement>('[data-gift-opening]')!;
  if (gift.shared) {
    opening.querySelector('[data-opening-name]')!.textContent = recipientName();
    opening.hidden = false;
    opening.querySelector<HTMLButtonElement>('[data-open-gift]')!.onclick = () => {
      opening.classList.add('is-closing');
      window.setTimeout(() => { opening.hidden = true; opening.classList.remove('is-closing'); }, 360);
      scene?.replay();
      void ui.playMusic();
      ui.openLetter();
    };
  }

  const dispose = () => {
    scene?.dispose();
    ui.dispose();
    disposeRecipient();
    greetingEdit.onclick = greetingSave.onclick = null;
    greetingInput.onkeydown = null;
    cinemaToggle.onclick = null;
    document.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('dblclick', onCanvasDoubleClick);
  };
  window.addEventListener('pagehide', (event) => { if (!event.persisted) dispose(); }, {once: true});
  import.meta.hot?.dispose(dispose);
}
void start();
