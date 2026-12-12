import {mountSoundtrack} from './soundtrack';
import {uploadAudio, uploadPhoto, giftLink} from '../gallery/share';
import {SHARE_CONFIG, giftConfig, type MemoryDefinition, type Theme} from '../config';
import {memoryIndex, prepareMemory} from '../gallery/images';
import type {PhotoEffectMode} from '../gallery/sheet';

interface GiftActions {
  initialMode: PhotoEffectMode;
  audioId?: string;
  readonly entries: readonly MemoryDefinition[];
  readonly recipient: string;
  readonly greeting: string;
  readonly letterTitle: string;
  readonly letter: string;
  readonly signature: string;
  readonly theme: Theme;
  showPhotos(): void;
  togglePhotoMode(): void;
  setLetterTitle(value: string): void;
  setLetter(value: string): void;
  setSignature(value: string): void;
  setTheme(value: Theme): void;
  openLetter(): void;
  celebrate(): void;
  saveCard(): void;
  update(entries: MemoryDefinition[]): void;
  pause(paused: boolean): void;
}

const themes: Array<[Theme,string]> = [
  ['champagne', 'Vàng Champagne'], ['rose', 'Hồng Rose Gold'],
  ['arctic', 'Băng Xanh Bắc Cực'], ['evergreen', 'Thông Xanh Cổ Điển'],
  ['aurora', 'Đa Sắc Hài Hòa'],
];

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
    <p class="celebration-message" data-celebration-message hidden>Chúc mừng Giáng sinh an lành</p>
    <div class="gift-actions" aria-label="Điều khiển trải nghiệm">
      <button type="button" data-sound aria-pressed="false">Nhạc: Tắt</button>
      <button type="button" data-effect>Hiệu ứng: Xoay quanh cây</button>
      <button type="button" data-edit aria-expanded="false" aria-controls="gift-gallery">Chỉnh sửa</button>
    </div>
    <section id="gift-gallery" aria-label="Chỉnh sửa" hidden>
      <div class="gallery-heading"><div><p class="eyebrow">Không gian kỷ niệm</p><h2>Chỉnh sửa</h2></div><div class="gallery-heading-actions"><button type="button" data-save-card>Lưu thiệp</button><button type="button" data-gallery-header-close aria-label="Đóng chỉnh sửa">Đóng</button></div></div>
      <div class="album-tools"><button type="button" data-upload>+ Thêm ảnh</button><input type="file" accept="image/*" multiple hidden><button type="button" data-clear-demos>Xóa ảnh mẫu</button><button type="button" data-share title="Tải ảnh và nhạc đã chọn lên Cloudinary và tạo liên kết">Chia sẻ link</button></div>
      <div class="share-result" hidden><p data-share-status role="status"></p><div data-share-output hidden><input aria-label="Link đã tạo" readonly><button type="button" data-copy>Sao chép</button></div></div>
      <section class="personalization" aria-label="Cá nhân hóa">
        <label class="field-label" for="letter-title-input">Thư tay Giáng sinh</label>
        <input id="letter-title-input" data-letter-title-input maxlength="120" aria-label="Tiêu đề thư">
        <textarea id="letter-input" data-letter-input maxlength="1200" rows="4" aria-label="Thư tay Giáng sinh"></textarea>
        <input id="letter-signature-input" data-letter-signature-input maxlength="120" aria-label="Ký tên" placeholder="Ký tên">
        <button type="button" data-letter-preview>Xem thử thư & pháo hoa</button>
        <small class="field-help">Tối đa 1200 ký tự · Lá thư mở từ nút xem thử hoặc khi mở quà được chia sẻ.</small>
        <div class="theme-picker"><span class="field-label">Chủ đề cây thông</span><div class="theme-swatches">${themes.map(([id,label]) => `<button type="button" class="theme-swatch theme-${id}" data-theme="${id}" aria-label="${label}" title="${label}"></button>`).join('')}<label class="theme-swatch theme-custom" data-theme="custom" aria-label="Chọn màu tùy chỉnh" title="Chọn màu tùy chỉnh"><span aria-hidden="true">+</span><input type="color" data-custom-color value="#f3d59b" aria-label="Màu tùy chỉnh"></label></div></div>
      </section>
      <section class="soundtrack" aria-label="Nhạc nền"><h3>Nhạc nền</h3><div class="track-row"><span data-track-name></span><button type="button" data-track-reset aria-label="Xóa nhạc đã thêm" hidden>×</button></div><div class="album-tools"><button type="button" data-track-pick>Chọn nhạc (≤ 5 MB)</button><input type="file" data-track-input accept="audio/mpeg,audio/mp4,audio/ogg,audio/webm,.mp3,.m4a,.ogg,.webm" hidden></div><audio loop preload="none"></audio></section>
      <p class="album-count" role="status"></p><div data-memories></div>
    </section>
    <dialog class="photo-zoom" aria-label="Ảnh phóng to" tabindex="-1"><img alt=""></dialog>
    <section class="letter-modal" data-letter-modal role="dialog" aria-modal="true" aria-label="Lá thư Giáng sinh" hidden>
      <button class="letter-envelope" data-letter-envelope data-state="closed" type="button" aria-label="Mở phong bì">
        <span class="letter-envelope-body" aria-hidden="true">
          <span class="letter-envelope-flap" data-letter-flap><span class="letter-seal">✦</span></span>
          <span class="letter-envelope-fold letter-envelope-fold-left"></span>
          <span class="letter-envelope-fold letter-envelope-fold-right"></span>
        </span>
        <span class="letter-envelope-hint">Chạm vào phong bì để mở thư</span>
      </button>
      <article class="letter-sheet" data-letter-sheet hidden>
        <button type="button" data-letter-close aria-label="Đóng thư">×</button>
        <p class="eyebrow" data-letter-title></p>
        <p data-letter-recipient></p>
        <p data-letter-content></p>
        <p data-letter-signature></p>
      </article>
    </section>
  `;
  panel.append(root);
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const sound = q<HTMLButtonElement>('[data-sound]');
  const upload = q<HTMLButtonElement>('[data-upload]');
  const edit = q<HTMLButtonElement>('[data-edit]');
  const gallery = q<HTMLElement>('#gift-gallery');
  const list = q<HTMLElement>('[data-memories]');
  const dialog = q<HTMLDialogElement>('.photo-zoom');
  const image = q<HTMLImageElement>('.photo-zoom img');
  const letterModal = q<HTMLElement>('[data-letter-modal]');
  const progress = q<HTMLProgressElement>('progress');
  const status = q<HTMLElement>('.gift-status');
  const celebrationMessage = q<HTMLElement>('[data-celebration-message]');
  const hint = q<HTMLElement>('.scene-hint span');
  const clearDemos = q<HTMLButtonElement>('[data-clear-demos]');
  const picker = q<HTMLInputElement>('input[accept="image/*"]');
  const letterInput = q<HTMLTextAreaElement>('[data-letter-input]');
  const letterTitleInput = q<HTMLInputElement>('[data-letter-title-input]');
  const letterSignatureInput = q<HTMLInputElement>('[data-letter-signature-input]');
  let opener: HTMLElement = edit;
  let toastTimerValue = toastTimer;
  function showStatus(message: string) {
    window.clearTimeout(toastTimerValue); status.textContent = message; status.classList.toggle('is-visible', Boolean(message));
    if (message) toastTimerValue = window.setTimeout(() => status.classList.remove('is-visible'), 2500);
  }
  const soundtrack = mountSoundtrack(root, sound, actions.audioId, showStatus);
  function show(index: number) { const memory = actions.entries[index]; if (!memory) return; active = index; image.src = memory.imageUrl; image.alt = memory.title; }
  let zoomAnimation: Animation | undefined;
  function open(index: number, source: HTMLElement = edit) { opener = source; show(index); actions.pause(true); if (dialog.open) return; dialog.showModal(); zoomAnimation = image.animate([{transform:'scale(.65)',opacity:0},{transform:'scale(1)',opacity:1}], {duration:320,easing:'cubic-bezier(.16, 1, .3, 1)',fill:'both'}); }
  function render() {
    const entries = actions.entries; list.replaceChildren(); clearDemos.disabled = !entries.some(memory => memory.isDefault);
    q('.album-count').textContent = entries.length ? `${entries.length} / ${SHARE_CONFIG.maxPhotos} ảnh` : 'Album trống · Thêm ảnh để bắt đầu.';
    letterInput.value = actions.letter;
    letterTitleInput.value = actions.letterTitle;
    letterSignatureInput.value = actions.signature;
    syncThemeButtons();
    entries.forEach((memory,index) => {
      const row = document.createElement('div'); row.className = 'album-row';
      row.innerHTML = '<img width="44" height="44" alt=""><button class="album-preview" aria-haspopup="dialog"><strong></strong><small></small></button><button data-modify>Sửa</button><button data-remove>Xóa</button>';
      const thumb = row.querySelector<HTMLImageElement>('img')!; thumb.loading='lazy'; thumb.src=memory.imageUrl;
      const preview = row.querySelector<HTMLButtonElement>('.album-preview')!; preview.querySelector('strong')!.textContent=memory.title; preview.querySelector('small')!.textContent=[memory.date,memory.caption].filter(Boolean).join(' · '); preview.title=memory.title; preview.onclick=()=>open(index,preview);
      row.querySelector<HTMLButtonElement>('[data-modify]')!.onclick=()=>{
        const form=document.createElement('form'); form.className='album-form';
        for(const [key,label] of [['title','Tiêu đề'],['caption','Chú thích'],['date','Ngày']] as const){const input=document.createElement('input');input.name=key;input.setAttribute('aria-label',label);input.placeholder=label;input.value=memory[key];input.required=key==='title';form.append(input);}
        const save=document.createElement('button');save.textContent='Lưu';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Hủy';cancel.onclick=render;form.append(save,cancel);form.onsubmit=e=>{e.preventDefault();const data=new FormData(form);const text=(key:string)=>String(data.get(key)).normalize('NFC').trim();actions.update(actions.entries.map(item=>item.id===memory.id?{...item,title:text('title'),caption:text('caption'),date:text('date')}:item));}; row.replaceWith(form); form.querySelector('input')!.focus();
      };
      row.querySelector<HTMLButtonElement>('[data-remove]')!.onclick=()=>{actions.update(actions.entries.filter(item=>item.id!==memory.id));if(memory.imageUrl.startsWith('blob:'))URL.revokeObjectURL(memory.imageUrl);};
      list.append(row);
    });
  }
  const saveCard = q<HTMLButtonElement>('[data-save-card]');
  function setEditor(opened:boolean){gallery.hidden=!opened;root.classList.toggle('is-editor-open', opened);edit.setAttribute('aria-expanded',String(opened));}
  const effect=q<HTMLButtonElement>('[data-effect]'); let currentMode=actions.initialMode; effect.onclick=actions.togglePhotoMode;
  function setPhotoControls(active:boolean,mode:PhotoEffectMode){currentMode=mode;effect.textContent=mode==='orbit'?'Hiệu ứng: Xoay quanh cây':'Hiệu ứng: Ảnh rơi';hint.textContent=active?'Chạm ảnh để xem lớn · Chạm cây lần nữa để ẩn ảnh':'Kéo để xoay · Chạm cây để hiện ảnh kỷ niệm';}
  clearDemos.onclick=()=>actions.update(actions.entries.filter(item=>!item.isDefault));
  edit.onclick=()=>setEditor(Boolean(gallery.hidden));
  q<HTMLButtonElement>('[data-gallery-header-close]').onclick=()=>{setEditor(false);edit.focus();};
  upload.onclick=()=>picker.click();
  letterInput.oninput=()=>actions.setLetter(letterInput.value);
  letterTitleInput.oninput=()=>actions.setLetterTitle(letterTitleInput.value);
  letterSignatureInput.oninput=()=>actions.setSignature(letterSignatureInput.value);
  function syncThemeButtons() {
    root.querySelectorAll<HTMLElement>('[data-theme]').forEach(button => {
      const activeTheme = button.dataset.theme === actions.theme ||
        (button.dataset.theme === 'custom' && actions.theme.startsWith('custom:'));
      button.setAttribute('aria-pressed', String(activeTheme));
      button.classList.toggle('is-active', activeTheme);
    });
    const custom = actions.theme.match(/^custom:(#[0-9a-fA-F]{6})$/)?.[1];
    if (custom) q<HTMLInputElement>('[data-custom-color]').value = custom;
  }
  root.querySelectorAll<HTMLButtonElement>('button[data-theme]').forEach(button=>button.onclick=()=>{
    actions.setTheme(button.dataset.theme as Theme);
    syncThemeButtons();
  });
  q<HTMLInputElement>('[data-custom-color]').oninput = event => {
    const value = (event.currentTarget as HTMLInputElement).value;
    actions.setTheme(`custom:${value}` as Theme);
    syncThemeButtons();
  };
  saveCard.onclick=()=>actions.saveCard();
  const letterTitle=q<HTMLElement>('[data-letter-title]');
  const letterRecipient=q<HTMLElement>('[data-letter-recipient]');
  const letterContent=q<HTMLElement>('[data-letter-content]');
  const letterSignature=q<HTMLElement>('[data-letter-signature]');
  const envelope=q<HTMLButtonElement>('[data-letter-envelope]');
  const letterSheet=q<HTMLElement>('[data-letter-sheet]');
  let letterRevealTimer: number | undefined;
  function openLetter(){
    window.clearTimeout(letterRevealTimer);
    letterTitle.textContent=actions.letterTitle.normalize('NFC');
    letterRecipient.textContent=`Gửi ${actions.recipient.normalize('NFC')}`;
    letterContent.textContent=actions.letter.normalize('NFC');
    letterSignature.textContent=actions.signature.normalize('NFC');
    envelope.dataset.state='closed';
    letterSheet.dataset.state='closed';
    letterSheet.hidden=true;
    letterModal.hidden=false;
    envelope.focus();
  }
  function openEnvelope() {
    if (envelope.dataset.state === 'opened') return;
    envelope.dataset.state='opened';
    letterRevealTimer=window.setTimeout(()=>{
      letterSheet.hidden=false;
      letterSheet.dataset.state='expanded';
      q<HTMLButtonElement>('[data-letter-close]').focus();
    }, 350);
  }
  envelope.onclick=openEnvelope;
  envelope.onkeydown=event=>{
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEnvelope();
    }
  };
  actions.openLetter = openLetter;
  const closeLetter=()=>{
    window.clearTimeout(letterRevealTimer);
    letterModal.hidden=true;
    letterSheet.hidden=true;
    letterSheet.dataset.state='closed';
    soundtrack.play().catch(()=>undefined);
    actions.celebrate();
    celebrationMessage.hidden=false;
    celebrationMessage.classList.remove('is-celebrating');
    void celebrationMessage.offsetWidth;
    celebrationMessage.classList.add('is-celebrating');
    window.setTimeout(()=>{celebrationMessage.hidden=true;}, 3300);
  };
  q<HTMLButtonElement>('[data-letter-close]').onclick=closeLetter;
  letterModal.onclick=e=>{if(e.target===letterModal)closeLetter();};
  q<HTMLButtonElement>('[data-letter-preview]').onclick=openLetter;
  const shareButton=q<HTMLButtonElement>('[data-share]'); const icon=document.querySelector<HTMLButtonElement>('[data-share-icon]')!; const result=q<HTMLElement>('.share-result'); const output=q<HTMLElement>('[data-share-output]'); const link=q<HTMLInputElement>('[aria-label="Link đã tạo"]'); const note=q<HTMLElement>('[data-share-status]');
  async function copy(){try{await navigator.clipboard.writeText(link.value);note.textContent='Đã sao chép link.';}catch{note.textContent='Link đã sẵn sàng. Chạm Sao chép hoặc chọn link để sao chép.';link.select();}}
  q<HTMLButtonElement>('[data-copy]').onclick=copy;
  async function share(){if(shareButton.disabled)return;setEditor(true);gallery.scrollTop=0;shareButton.disabled=icon.disabled=true;result.hidden=false;output.hidden=true;const entries=actions.entries.filter(m=>!m.isDefault);const ids:string[]=[];const pending=entries.filter(m=>!m.cloudinaryId).length;const track=soundtrack.current();let sent=0;try{for(const entry of entries){let id=entry.cloudinaryId;if(!id){note.textContent=`Đang tải ảnh lên… (${++sent}/${pending})`;id=await uploadPhoto(entry,controller.signal);actions.update(actions.entries.map(m=>m.id===entry.id?{...m,cloudinaryId:id}:m));}ids.push(id);}if(track.file&&!track.id){note.textContent='Đang tải nhạc lên…';track.id=await uploadAudio(track.file,controller.signal);}note.textContent='Đang tạo link…';link.value=await giftLink(actions.recipient,currentMode,ids,controller.signal,track.id,actions.greeting,actions.letter,actions.theme,actions.letterTitle,actions.signature);output.hidden=false;await copy();}catch{note.textContent='Chưa thể chia sẻ. Kiểm tra kết nối rồi thử lại; ảnh vẫn ở trong album.';}finally{shareButton.disabled=icon.disabled=false;}}
  shareButton.onclick=share; icon.addEventListener('click',share,{signal:controller.signal});
  function closeZoom(){if(!zoomAnimation){dialog.close();return;}zoomAnimation.onfinish=()=>dialog.close();zoomAnimation.reverse();}
  dialog.onclick=closeZoom;dialog.oncancel=e=>{e.preventDefault();closeZoom();};const move=(offset:number)=>show(memoryIndex(active,offset,actions.entries.length));dialog.onclose=()=>{zoomAnimation?.cancel();zoomAnimation=undefined;actions.pause(false);opener.focus();};dialog.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}};
  picker.onchange=async()=>{const files=[...(picker.files??[])];picker.value='';upload.disabled=true;let added=0;let full=false;for(const file of files){if(actions.entries.length>=SHARE_CONFIG.maxPhotos){full=true;break;}try{const item=await prepareMemory(file);if(controller.signal.aborted){URL.revokeObjectURL(item.imageUrl);return;}if(!added)actions.showPhotos();actions.update([...actions.entries,item]);added++;}catch{}}if(controller.signal.aborted)return;upload.disabled=false;if(full)showStatus(`Tối đa ${SHARE_CONFIG.maxPhotos} ảnh kỷ niệm.`);else showStatus([added?`Đã thêm ${added} ảnh trong phiên này.`:'',files.length>added?`Không mở được ${files.length-added} tệp.`:''].filter(Boolean).join(' '));};
  render();setPhotoControls(false,actions.initialMode);
  return {setProgress(value:number){progress.value=value;progress.hidden=value>=1;},setCycle(cycle:number){progress.dataset.cycle=String(cycle);},setPhotoControls,open,openLetter,playMusic:()=>soundtrack.play(),render,dispose(){controller.abort();zoomAnimation?.cancel();window.clearTimeout(toastTimerValue);soundtrack.dispose();actions.entries.filter(m=>m.imageUrl.startsWith('blob:')).forEach(m=>URL.revokeObjectURL(m.imageUrl));root.remove();}};
}
