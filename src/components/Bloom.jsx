import { useLayoutEffect, useRef } from 'react';
import * as T from 'three';

// A closed, fluted petal. Each ring follows the petal's curved midrib.
function petalGeometry() {
  const vertices=[], indices=[];
  const rows=60, sides=44;
  for(let i=0;i<=rows;i++){
    const u=i/rows, width=Math.pow(Math.max(.0001,Math.sin(Math.PI*u)),.48)*(.24+.66*u);
    for(let j=0;j<sides;j++){
      const a=j/sides*2*Math.PI, v=Math.cos(a);
      const x=width*v+.15*u*u;
      const y=.18+2.12*u-.075*u**5*width*Math.cos(4*v);
      const z=.18*Math.sin(5*u)+.58*u**3+.21*v*v*width+
        width*(.42*Math.sin(a)+.045*Math.cos(10*v+u)+.015*Math.cos(27*v));
      vertices.push(x,y,z);
      if(i<rows){
        const p=i*sides+j,q=i*sides+(j+1)%sides;
        indices.push(p,p+sides,q,q,p+sides,q+sides);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export default function Bloom({ variant }) {
  const canvas=useRef(null), mode=useRef(variant);
  mode.current=variant;
  useLayoutEffect(()=>{
    const el=canvas.current;
    let renderer;
    try {renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true});}
    catch {el.classList.add("no-webgl");return;}
    const scene=new T.Scene(), camera=new T.OrthographicCamera(-3,3,3,-3,.1,40);
    camera.position.z=12;
    const head=new T.Group();
    head.position.y=.48;scene.add(head);
    const paint=(color,roughness=.28)=>new T.MeshPhysicalMaterial({color,roughness,clearcoat:.34,clearcoatRoughness:.22,side:T.DoubleSide});
    const red=paint(0xff3514),dark=paint(0x143723,.38),yellow=paint(0xffb506,.45),ink=paint(0x28140a,.44);
    const geo=petalGeometry(),petals=[];
    for(let i=0;i<9;i++){
      const pivot=new T.Group(),petal=new T.Mesh(geo,red);
      pivot.rotation.z=i*Math.PI*2/9;
      petal.scale.set(1.1,.94+.08*Math.sin(i*13),1);
      petal.rotation.y=.29;
      pivot.add(petal);head.add(pivot);petals.push(petal);
    }
    const stalk=new T.CatmullRomCurve3([new T.Vector3(1.3,-4,-1.7),new T.Vector3(.9,-2.7,-1.3),new T.Vector3(-.16,-1.7,-.8),new T.Vector3(0,.48,-.4)]);
    scene.add(new T.Mesh(new T.TubeGeometry(stalk,64,.09,14,false),dark));
    for(const [x,y,angle,size] of [[-.04,-2.04,-.92,.92],[.93,-2.68,1.25,1.16]]){
      const leaf=new T.Mesh(geo,dark);
      leaf.position.set(x,y,-1.18);leaf.rotation.set(.1,.4,angle);
      leaf.scale.set(.61,size,.55);scene.add(leaf);
    }
    const ball=new T.SphereGeometry(1,30,20);
    const core=new T.Mesh(ball,ink);
    core.scale.set(.59,.59,.34);core.position.z=.34;head.add(core);
    // Fibonacci phyllotaxis keeps the pollen evenly spaced over the dome.
    const seeds=new T.InstancedMesh(new T.SphereGeometry(1,9,7),yellow,480);
    const one=new T.Object3D();
    for(let i=0;i<480;i++){
      const r=Math.sqrt(i/480),a=i*2.399963;
      one.position.set(.59*r*Math.cos(a),.59*r*Math.sin(a),.35+.34*Math.sqrt(1-r*r));
      one.scale.setScalar(.026+.012*Math.sin(i*16)**2);
      one.updateMatrix();seeds.setMatrixAt(i,one.matrix);
    }
    head.add(seeds);
    scene.add(new T.HemisphereLight(0xfff9fe,0xffd3d3,1.6));
    for(const [x,y,z,power] of [[-4,6,5,2.3],[3,2,-4,3.6],[5,-1,2,1]]){
      const light=new T.DirectionalLight(0xffffff,power);
      light.position.set(x,y,z);scene.add(light);
    }
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let x=0,y=0,visible=false,raf=0,start=performance.now(),last=start,turn=0,previous=0;
    const colors=[0xff310c,0x4834ff,0xff53ac].map(c=>new T.Color(c));
    function point(e){
      const b=el.getBoundingClientRect();
      x=(e.clientX-b.left)/b.width-.5;y=(e.clientY-b.top)/b.height-.5;
    }
    function reset(){x=y=0}
    function draw(now){
      if(previous!==mode.current){previous=mode.current;turn+=Math.PI*2/3;}
      const dt=Math.min(.06,(now-last)/1000);last=now;
      const t=(now-start)/1000,still=reduced.matches;
      const ease=still?1:1-Math.exp(-dt*6);
      const open=still?1:1-Math.pow(Math.max(0,1-t/1.35),4);
      head.rotation.x+=(-.2+(still?0:y*.65+Math.sin(t*1.2)*.07)-head.rotation.x)*ease;
      head.rotation.y+=(-.32+(still?0:x*.95+Math.cos(t)*.1)-head.rotation.y)*ease;
      head.rotation.z+=((still?0:turn+.12*Math.sin(.7*t))+.45*(1-open)-head.rotation.z)*ease;
      red.color.lerp(colors[previous],ease);
      for(let i=0;i<9;i++) petals[i].rotation.x=(1-open)*1.27+.13*Math.sin(4*i)+(still?0:.045*Math.sin(t*1.7+i));
      renderer.render(scene,camera);
      if(visible&&!still)raf=requestAnimationFrame(draw);
    }
    // A fullscreen dialog can occlude the canvas without changing its intersection.
    let covered=false;
    function checkOverlay(){
      const next=!!document.querySelector("dialog[open]");
      if(next!==covered){covered=next;refresh()}
    }
    const overlays=new MutationObserver(checkOverlay);
    overlays.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"],childList:true});
    covered=!!document.querySelector("dialog[open]");
    function refresh(){cancelAnimationFrame(raf);if(visible&&!covered)raf=requestAnimationFrame(draw)}
    // Paint the folded petals before the browser presents the hero.
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    renderer.setSize(el.clientWidth,el.clientHeight,false);
    start=last=performance.now();
    draw(start);
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()});
    observer.observe(el);
    const resize=new ResizeObserver(()=>{
      const ratio=Math.min(devicePixelRatio,1.65);
      const w=el.clientWidth,h=el.clientHeight;
      if (!w || !h || (el.width===Math.floor(w*ratio) && el.height===Math.floor(h*ratio))) return;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      cancelAnimationFrame(raf);
      if(!covered)draw(performance.now());
    });
    resize.observe(el);
    el.addEventListener('pointermove',point);el.addEventListener('pointerleave',reset);
    reduced.addEventListener('change',refresh);
    const poster=el.closest('.poster');
    function updateColor(){ requestAnimationFrame(refresh) }
    poster.addEventListener('click',updateColor);
    return ()=>{
      visible=false;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();
      el.removeEventListener('pointermove',point);el.removeEventListener('pointerleave',reset);
      reduced.removeEventListener('change',refresh);
      poster.removeEventListener('click',updateColor);
      const resources=new Set();
      scene.traverse(o=>{if(o.isMesh){resources.add(o.material);resources.add(o.geometry)}});
      resources.forEach(o=>o.dispose());seeds.dispose();overlays.disconnect();renderer.dispose();
    };
  },[]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
