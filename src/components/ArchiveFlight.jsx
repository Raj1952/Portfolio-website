import ArchivePoster from "./ArchivePoster";
import {useLayoutEffect,useRef} from "react";

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)};
const mix=(a,b,t)=>a+(b-a)*t;

// The same focal length, lens and cover spacing drive the flight and live reel.
export const pitch=20;
export const arcSpeed=.46;
export const radiusFor=width=>width/(1.82*Math.tan(Math.PI/18));
export const lensFor=(w,h)=>Math.min(Math.max(w*.26,Math.min(340,w*.89)),h*1.18);
export function projection(focal,radius,angle,distance=0,roll=0,tilt=0){
  return `perspective(${focal}px) translateZ(${focal-distance}px) rotateZ(${roll}deg) rotateX(${tilt}deg) rotateY(${angle}deg) translateZ(${-radius}px)`;
}

export default function ArchiveFlight({items,index,finish}){
  const overlay=useRef(null);
  const end=useRef(finish);
  end.current=finish;
  useLayoutEffect(()=>{
    const el=overlay.current;
    const reel=el.parentElement.querySelector(".arc-reel");
    const sky=el.querySelector(".flight-sky");
    const counter=el.querySelector("output");
    const cards=[...el.querySelectorAll(".flight-card")];
    let target,width,height,radius;
    function measure(){
      target=reel.getBoundingClientRect();
      width=el.clientWidth;height=el.clientHeight;
      const size=reel.querySelector("button:not([hidden])").offsetWidth;
      radius=radiusFor(size);
      el.style.setProperty("--tile",size+"px");
    }
    measure();
    const resize=new ResizeObserver(measure);
    resize.observe(reel);
    const start=performance.now();
    let raf;
    function draw(now){
      const ms=now-start;
      const progress=clamp(ms/1780);
      counter.textContent=String(Math.floor((1-(1-progress)**3)*100)).padStart(3,"0");
      const fly=smooth((ms-2350)/1380);
      const dock=smooth((ms-3240)/940);
      const orbit=smooth((ms-250)/3260);
      const glide=arcSpeed*pitch*(Math.min(ms,4180)-4180)/1000*smooth((ms-2780)/770);
      const reveal=smooth((ms-1650)/870);
      const distance=radius*3.65*(1-fly);
      const reach=Math.min(width*(width<600?.264:.224),height*.34);
      const focal=mix(reach,lensFor(target.width,target.height),fly)*(1+distance/radius);
      const tilt=-23*(1-fly),roll=-18*(1-fly);
      const centerX=mix(width/2,target.left+target.width/2,dock);
      const centerY=mix(height/2,target.top+target.height/2,dock);
      el.style.setProperty("--cx",centerX+"px");
      el.style.setProperty("--cy",centerY+"px");
      const bounds=[target.top,width-target.right,height-target.bottom,target.left];
      el.style.clipPath="inset("+bounds.map(px=>px*dock+"px").join(" ")+" round "+dock*24+"px)";
      sky.style.opacity=reveal;
      sky.style.transform="scale("+mix(1.13,1,dock)+")";
      el.style.opacity=1-smooth((ms-3960)/220);
      el.style.setProperty("--fade",1-smooth((ms-2180)/510));
      for(let i=0;i<cards.length;i++){
        const card=cards[i];
        const slot=(i+9)%18;
        const grow=1-(1-clamp((ms-260-i*78)/510))**3;
        const angle=-slot*pitch+48*(1-orbit)+glide;
        const z=-Math.cos(angle*Math.PI/180);
        const vanish=z>0?1-smooth((fly-.34)/.25):1;
        card.style.opacity=grow*vanish;
        card.style.zIndex=String(120+Math.round(z*100));
        card.style.transform=projection(focal,radius,angle,distance,roll,tilt)+" scale("+(.15+.85*grow)+")";
        card.firstElementChild.style.transform=distance*z>radius?"scaleX(-1)":"none";
      }
      if(ms>=4180)end.current();
      else raf=requestAnimationFrame(draw);
    }
    raf=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(raf);resize.disconnect()};
  },[]);
  return <div className="flight" ref={overlay}>
    <div className="flight-sky"/>
    <div className="sky-flecks" aria-hidden="true">{Array.from({length:18},(_,i)=>
      <i key={i} style={{left:((i*41)%100)+"%",top:((i*67)%100)+"%",animationDelay:(1.7+(i%6)*.085)+"s"}}/>
    )}</div>
    <div className="flight-brand">RJ<span>.</span></div>
    <div className="flight-count" aria-hidden="true"><small>Story archive</small><output>000</output><sup>%</sup></div>
    {Array.from({length:18},(_,i)=>{
      const offset=i-9;
      const item=items[(index+offset+items.length*2)%items.length];
      return <div key={i} className="flight-card"><ArchivePoster item={item} priority={i<5 || Math.abs(offset)<=3?"high":"auto"}/></div>
    })}
    <button type="button" onClick={finish} className="flight-skip">Skip ↗</button>
  </div>;
}
