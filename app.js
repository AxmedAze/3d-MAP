import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js';

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f16);
const camera = new THREE.PerspectiveCamera(50, container.clientWidth/container.clientHeight, 0.1, 1000);
camera.position.set(0, 40, 80);
const controls = new OrbitControls(camera, renderer.domElement);

const amb = new THREE.AmbientLight(0xffffff, 0.9);
const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(30,60,40);
scene.add(amb, dir);
scene.add(new THREE.DirectionalLight(0xffffff,0.4)).position.set(-30,40,-20);

let mesh, texture, hm, geom;
const settings = { vegHeight: 9.0, bldgHeight: 8.0, groundBump: 1.0, carBump: 1.6 };
let zScale = 1.0;

function toHSV(r,g,b){
  const rf=r/255,gf=g/255,bf=b/255;
  const cmax=Math.max(rf,gf,bf), cmin=Math.min(rf,gf,bf);
  const d=cmax-cmin || 1e-6;
  let h=0;
  if(cmax===rf) h=(60*((gf-bf)/d)+360)%360;
  else if(cmax===gf) h=60*((bf-rf)/d)+120;
  else h=60*((rf-gf)/d)+240;
  const s=d/(cmax+1e-6), v=cmax;
  return [h,s,v];
}

function buildHeightmap(img){
  const w=img.width, h=img.height;
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
  const ctx=cv.getContext('2d'); ctx.drawImage(img,0,0,w,h);
  const {data}=ctx.getImageData(0,0,w,h);
  const arr=new Float32Array(w*h);
  const bright=new Uint8Array(w*h);
  const id=(x,y)=>y*w+x;

  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const r=data[i], g=data[i+1], b=data[i+2];
      const [H,S,V]=toHSV(r,g,b);
      const veg = H>=60 && H<=150 && S>0.25 && V>0.2;
      const building = (S<0.25 && V>0.5) || (((H<40)||(H>320)||(H>200 && H<260)) && S<0.45 && V>0.4);
      const ground = (S<0.35 && V<0.6) && !building;
      let z=0;
      if(veg) z=settings.vegHeight;
      else if(building) z=settings.bldgHeight;
      else if(ground) z=settings.groundBump*(0.4 - V)*0.4;
      arr[id(x,y)]=z;
      if(V>0.8 && S>0.2) bright[id(x,y)]=1;
    }
  }
  for(let y=1;y<h-1;y++){
    for(let x=1;x<w-1;x++){
      let c=0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) c+=bright[id(x+dx,y+dy)];
      if(c>=2 && c<=5) arr[id(x,y)]=Math.max(arr[id(x,y)], settings.carBump);
    }
  }
  // simple 3x3 blur
  const out=new Float32Array(w*h);
  for(let y=1;y<h-1;y++){
    for(let x=1;x<w-1;x++){
      let s=0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) s+=arr[id(x+dx,y+dy)];
      out[id(x,y)]=s/9;
    }
  }
  return {w,h,data:out,canvas:cv};
}

function rebuild(){
  // dispose old
  if(mesh){ scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
  const W=hm.w, H=hm.h;
  geom = new THREE.PlaneGeometry(W-1, H-1, W-1, H-1);
  geom.rotateX(-Math.PI/2);
  const pos=geom.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=i%W, y=Math.floor(i/W);
    const z=hm.data[y*W+x]*zScale;
    pos.setY(i, pos.getY(i)+z);
  }
  pos.needsUpdate=true;
  const mat=new THREE.MeshStandardMaterial({ map: texture, metalness:0, roughness:1 });
  mesh=new THREE.Mesh(geom, mat);
  scene.add(mesh);
}

function init(){
  const loader=new THREE.TextureLoader();
  loader.load(window.__AERIAL_DATA_URL__, (tex)=>{
    texture=tex; tex.minFilter=THREE.LinearFilter; tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
    const img = tex.image;
    // limit width to ~256 for density
    if(img.width>256){
      const c=document.createElement('canvas'); const s=256/img.width; c.width=256; c.height=Math.max(64, img.height*s);
      const ct=c.getContext('2d'); ct.drawImage(img,0,0,c.width,c.height);
      const durl=c.toDataURL('image/png');
      loader.load(durl, t2=>{ texture=t2; hm=buildHeightmap(t2.image); rebuild(); updateDL(); });
    } else { hm=buildHeightmap(img); rebuild(); updateDL(); }
  });
}

function updateDL(){
  // export heightmap as PNG for download
  const w=hm.w, h=hm.h;
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const ctx=c.getContext('2d'); const imgd=ctx.createImageData(w,h);
  let min=Infinity, max=-Infinity;
  for(const v of hm.data){ if(v<min)min=v; if(v>max)max=v; }
  for(let i=0;i<hm.data.length;i++){ const t=(hm.data[i]-min)/(max-min+1e-6); const v=(t*255)|0; imgd.data[i*4]=imgd.data[i*4+1]=imgd.data[i*4+2]=v; imgd.data[i*4+3]=255; }
  ctx.putImageData(imgd,0,0);
  const url=c.toDataURL('image/png');
  const a=document.getElementById('dl'); a.href=url;
}

init();

// UI
const z = document.getElementById('z'); const zv=document.getElementById('zv');
z.addEventListener('input', ()=>{ zScale=parseFloat(z.value); zv.textContent=zScale.toFixed(2); if(hm) rebuild(); });
document.getElementById('veg').addEventListener('change', e=>{ settings.vegHeight=parseFloat(e.target.value||0); if(hm) rebuild(); });
document.getElementById('bldg').addEventListener('change', e=>{ settings.bldgHeight=parseFloat(e.target.value||0); if(hm) rebuild(); });
document.getElementById('gb').addEventListener('change', e=>{ settings.groundBump=parseFloat(e.target.value||0); if(hm) rebuild(); });
document.getElementById('car').addEventListener('change', e=>{ settings.carBump=parseFloat(e.target.value||0); if(hm) rebuild(); });

window.addEventListener('resize', ()=>{
  renderer.setSize(container.clientWidth, container.clientHeight);
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
});
