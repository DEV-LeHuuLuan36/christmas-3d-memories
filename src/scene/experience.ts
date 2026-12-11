import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {MemoryDefinition} from '../config';
import {winterLights} from './lights';
import {contactSheet} from '../gallery/sheet';

export interface SceneExperience { replay():void; setGallery(open:boolean):void; setMemories(items:MemoryDefinition[],page:number):void; dispose():void; }
export function mountExperience(canvas:HTMLCanvasElement, initial:MemoryDefinition[], onPick:(index:number)=>void, onMode:(gallery:boolean)=>void, onProgress:(value:number)=>void):SceneExperience|undefined {
  let renderer:T.WebGLRenderer;
  try {renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});} catch {return}
  const scene=new T.Scene();scene.fog=new T.FogExp2(0x050a14,.035);
  const camera=new T.PerspectiveCamera(38,1,.1,100);camera.position.set(0,.1,8.7);
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=6;controls.maxDistance=12;controls.minPolarAngle=1.05;controls.maxPolarAngle=2.05;controls.target.set(0,.1,0);
  const ambient=new T.HemisphereLight(0x7c8ea4,0x050a14,.72), key=new T.PointLight(0xffe6b6,3.2,12);key.position.set(-2,4,3);scene.add(ambient,key);
  const lights=winterLights();scene.add(lights.root);scene.add(camera);const sheet=contactSheet(camera);initial.forEach(m=>sheet.add(m));
  const ray=new T.Raycaster(), pointer=new T.Vector2();let introStart=performance.now(),introDone=false,morph=0,targetMorph=0,down:{x:number;y:number}|undefined,disposed=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activePointers=new Set<number>();
  const onPointerMove=(e:PointerEvent)=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)down=undefined};
  const onCancel=(e:PointerEvent)=>{activePointers.delete(e.pointerId);down=undefined};
  const onPointerDown=(e:PointerEvent)=>{activePointers.add(e.pointerId);down=activePointers.size===1&&e.button===0?{x:e.clientX,y:e.clientY}:undefined};
  const onPointerUp=(e:PointerEvent)=>{activePointers.delete(e.pointerId);if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>12){down=undefined;return}const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const index=targetMorph===1?sheet.pick(ray):undefined;ray.params.Points.threshold=.15;if(index!==undefined)onPick(index);else if(targetMorph<.5&&ray.intersectObject(lights.tree).length){targetMorph=1;onMode(true);sheet.show(sheet.page(),performance.now()/1000)}down=undefined};
  canvas.addEventListener('pointermove',onPointerMove);canvas.addEventListener('pointercancel',onCancel);canvas.addEventListener('pointerdown',onPointerDown);canvas.addEventListener('pointerup',onPointerUp);
  const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(38)/2)/Math.min(1,camera.aspect)));camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);lights.resize(renderer.getPixelRatio()*h,w<600)};const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  let last=performance.now();const frame=(now:number)=>{if(disposed)return;const time=now/1000;const intro=introDone||reduced?1:Math.min(1,(now-introStart)/4200);if(intro>=1&&!introDone){introDone=true;onProgress(1)}else if(!introDone)onProgress(intro);morph=T.MathUtils.damp(morph,targetMorph,reduced?1000:4,Math.min(.15,(now-last)/1000));last=now;lights.update(time,intro,morph,camera);sheet.update(time,morph,reduced);controls.update();renderer.render(scene,camera);requestAnimationFrame(frame)};requestAnimationFrame(frame);
  return {setMemories(items,page){sheet.setMemories(items,page)},replay(){introStart=performance.now();introDone=false;targetMorph=0;onMode(false);onProgress(0)},setGallery(open){targetMorph=open?1:0;if(open)sheet.show(sheet.page(),performance.now()/1000);onMode(open)},dispose(){disposed=true;ro.disconnect();canvas.removeEventListener('pointermove',onPointerMove);canvas.removeEventListener('pointercancel',onCancel);canvas.removeEventListener('pointerdown',onPointerDown);canvas.removeEventListener('pointerup',onPointerUp);controls.dispose();sheet.dispose();lights.root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points){o.geometry.dispose();const m=o.material;if(Array.isArray(m))m.forEach(x=>x.dispose());else m.dispose()}});renderer.dispose()}};
}


