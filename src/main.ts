import {giftConfig,memories} from './config';
import {mountExperience} from './scene/experience';
import {mountGiftUI} from './ui/controls';
import './styles.css';
document.title=giftConfig.title;document.querySelector('#gift-title')!.textContent=giftConfig.title;document.querySelector('#recipient')!.textContent=giftConfig.recipient;document.querySelector('#greeting')!.textContent=giftConfig.greeting;
const canvas=document.querySelector<HTMLCanvasElement>('#scene')!,panel=document.querySelector<HTMLElement>('.glass-panel')!;
let scene:ReturnType<typeof mountExperience>;
const ui=mountGiftUI(panel,{replay:()=>scene?.replay(),mode:open=>scene?.setGallery(open),update:(items,p)=>scene?.setMemories(items,p)});
scene=mountExperience(canvas,memories,i=>ui.open(i),v=>ui.setMode(v),v=>ui.setProgress(v));
if(!scene){canvas.hidden=true;panel.classList.add('fallback');ui.setProgress(1)}
const dispose=()=>{scene?.dispose();ui.dispose()};
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()},{once:true});import.meta.hot?.dispose(dispose);
