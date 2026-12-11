import * as T from 'three';

// One draw call per particle layer. Animation lives on the GPU, not in per-frame buffers.
export function winterLights() {
  let seed = 192412;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const root = new T.Group();
  const uniforms = { uTime:{value:0}, uIntro:{value:0}, uMorph:{value:0}, uGlow:{value:0}, uPixels:{value:700} };
  function cloud(snow: boolean) {
    const n = snow ? 240 : 5200, pos=[], field=[], factors=[], colors=[];
    const palette = (snow ? ['#e9f0fa','#ccdee5'] : ['#f3d59b','#fff1d0','#ddd5c4','#aa926d']).map(c=>new T.Color(c));
    for(let i=0;i<n;i++) {
      const h=rand(), a=rand()*2*Math.PI, k=rand();
      const strand=i%5===0, angle=strand ? 8*Math.PI*h+rand()*.055 : a;
      const r=(1-h)**.8*(strand ? 2.05 : (1.25+.75*Math.sqrt(rand()))*(.85+.15*Math.cos(2*Math.PI*(h*6+.13*Math.sin(a*4)))));
      pos.push(...(snow ? [(rand()-.5)*17,(rand()-.5)*11,(rand()-.5)*11] : [Math.cos(angle)*r, h*4.8-2.4,Math.sin(angle)*r]));
      field.push(Math.cos(a)*(2+rand()*6), (rand()-.5)*8,Math.sin(a)*(1+rand()*5)-2);
      factors.push(h,k,rand());colors.push(...palette[Math.floor(rand()*palette.length)].toArray());
    }
    const g=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['field',field],['factor',factors],['color',colors]] as const)g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    const material=new T.ShaderMaterial({uniforms,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      defines:snow ? {SNOW:1} : {},vertexShader:`
        attribute vec3 field,factor; uniform float uTime,uIntro,uMorph,uGlow,uPixels; varying vec3 tint; varying float opacity;
        void main(){ vec3 p=position;float s; tint=color;
        #ifdef SNOW
          p.y=mod(p.y+5.5-uTime*(.09+factor.z*.14),11.)-5.5;p.x+=.28*sin(uTime*.22+factor.x*30.);
          opacity=(.16+.28*factor.y)*(1.-.65*uMorph);s=.024+.022*factor.z;
        #else
          float grow=smoothstep(factor.x*.84,factor.x*.84+.16,uIntro);float a=(1.-grow)*3.8+uTime*.06;
          p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz*(1.+(1.-grow)*.55); p.y-=(1.-grow)*.55;
          p=mix(p,field,uMorph);opacity=grow*(.47+.52*factor.z)*(.93+.07*sin(factor.x*82.+uTime))*(1.-uMorph*.51)*(1.+uGlow*.28);
          s=(.025+.044*pow(factor.y,3.))*(1.+uGlow*.18);
        #endif
          vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp(s*uPixels/max(1.,-eye.z),1.4,22.);
        }`,fragmentShader:`varying vec3 tint;varying float opacity;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>=1.)discard;
          gl_FragColor=vec4(tint,(exp(-4.*r*r)-.0183)*opacity);
          #include <colorspace_fragment>
        }`});
    const points=new T.Points(g,material);points.frustumCulled=false;root.add(points);return points;
  }
  const tree=cloud(false),snow=cloud(true);
  const starShape=new T.Shape();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?.035:.22;const x=r*Math.cos(a),y=r*Math.sin(a)*(1.25);if(i)starShape.lineTo(x,y);else starShape.moveTo(x,y)}starShape.closePath();
  const star=new T.Mesh(new T.ShapeGeometry(starShape),new T.MeshBasicMaterial({color:'#fff1d0',side:T.DoubleSide,transparent:true}));star.position.y=2.54;root.add(star);
  const wing=new T.Shape();wing.moveTo(0,0);wing.bezierCurveTo(.08,.08,.27,.22,.25,.09);wing.bezierCurveTo(.24,.025,.17,-.015,.12,-.02);wing.bezierCurveTo(.18,-.13,.07,-.16,0,0);
  const wingGeo=new T.ShapeGeometry(wing,10);const butterflies=Array.from({length:8},(_,i)=>{
    const body=new T.Group(), material=new T.MeshBasicMaterial({color:['#f3d59b','#c0dbe3','#eee7d7','#d2b5b5'][i%4],side:T.DoubleSide,transparent:true,opacity:.85});
    const left=new T.Mesh(wingGeo,material),right=left.clone();right.scale.x=-1;body.add(left,right);root.add(body);return {body,left,right};
  });
  return {root, tree, resize(height:number,mobile:boolean){uniforms.uPixels.value=height*1.3;tree.geometry.setDrawRange(0,mobile?2600:5200);snow.geometry.setDrawRange(0,mobile?95:240)},
    update(t:number,intro:number,morph:number,camera:T.Camera,glow=0){uniforms.uTime.value=t;uniforms.uIntro.value=intro;uniforms.uMorph.value=morph;uniforms.uGlow.value=glow;
      star.quaternion.copy(camera.quaternion);star.material.opacity=T.MathUtils.smoothstep(intro,.85,1)*(1-morph)*(0.82+glow*.18);star.visible=star.material.opacity>.001;star.scale.setScalar(1+glow*.08);
      butterflies.forEach(({body,left,right},i)=>{const a=i*2.39996+t*(.10+i*.004);body.position.set(2.3*Math.cos(a),-1.55+i*.44+.28*Math.sin(a*2),1.8*Math.sin(a));body.rotation.set(.25, -a+.6,.25*Math.sin(a));body.scale.setScalar(.74*intro*(1-.65*morph));left.rotation.y=.30+.67*Math.sin(t*2.8+i);right.rotation.y=-left.rotation.y;});
    }};
}
