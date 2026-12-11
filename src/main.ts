import {readGift} from './gallery/share';
import {giftConfig, SHARE_CONFIG} from './config';
import {mountExperience} from './scene/experience';
import {mountGiftUI} from './ui/controls';
import {mountRecipient} from './ui/recipient';
import './styles.css';
document.title = giftConfig.title;
document.querySelector('#gift-title')!.textContent = giftConfig.title;
const disposeRecipient = mountRecipient(document.querySelector('.recipient-line')!, giftConfig.recipient);
document.querySelector('#greeting')!.textContent = giftConfig.greeting;

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const panel = document.querySelector<HTMLElement>('.glass-panel')!;
let scene: ReturnType<typeof mountExperience>;
const gift = readGift(new URLSearchParams(location.search));
let album = gift.entries;
const ui = mountGiftUI(panel, {
  initialMode: gift.mode,
  get entries() { return album; },
  showPhotos: () => scene?.setPhotosVisible(true),
  togglePhotoMode: () => scene?.togglePhotoMode(),
  update(items) {
    album = items.slice(0, SHARE_CONFIG.maxPhotos);
    scene?.setMemories(album);
    ui.render();
  },
  pause: paused => scene?.pauseRain(paused),
});
scene = mountExperience(
  canvas,
  album,
  (index) => ui.open(index),
  (active, mode) => ui.setPhotoControls(active, mode),
  (value) => ui.setProgress(value),
  (cycle) => ui.setCycle(cycle),
  gift.mode,
);
if (gift.visible) scene?.setPhotosVisible(true);
if (!scene) {
  canvas.hidden = true;
  panel.classList.add('fallback');
  ui.setProgress(1);
}
const dispose = () => {
  scene?.dispose();
  ui.dispose();
  disposeRecipient();
};
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) dispose();
}, {once: true});
import.meta.hot?.dispose(dispose);
