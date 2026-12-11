import {readGift} from './gallery/share';
import {giftConfig, SHARE_CONFIG} from './config';
import {mountExperience} from './scene/experience';
import {mountGiftUI} from './ui/controls';
import {mountRecipient} from './ui/recipient';
import './styles.css';
async function start() {
  document.title = giftConfig.title;
  document.querySelector('#gift-title')!.textContent = giftConfig.title;
  const gift = await readGift(new URLSearchParams(location.search));
  const disposeRecipient = mountRecipient(
    document.querySelector('.recipient-line')!,
    giftConfig.recipient,
    gift.recipient,
  );
  document.querySelector('#greeting')!.textContent = giftConfig.greeting;

  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const panel = document.querySelector<HTMLElement>('.glass-panel')!;
  let scene: ReturnType<typeof mountExperience>;
  let album = gift.entries;
  const ui = mountGiftUI(panel, {
    initialMode: gift.mode,
    audioId: gift.audioId,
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
  const dispose = () => {
    scene?.dispose();
    ui.dispose();
    disposeRecipient();
  };
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) dispose();
  }, {once: true});
  import.meta.hot?.dispose(dispose);
}
void start();
