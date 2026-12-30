import thumbs from "../data/thumbs.json";
import fast from "../data/fast.json";
import { useLayoutEffect, useRef } from "react";
import {arcSpeed,projection,lensFor,radiusFor,pitch} from "./ArchiveFlight";
import { animate, stagger } from "animejs";

const wrap = (x, count) => ((x % count) + count) % count;
const distance = (x, count) => wrap(x + count / 2, count) - count / 2;

// Position and velocity are measured in covers and covers/second. Only the
// closest index enters React state. The rest of the movement stays on the reel.
export default function ArchiveReel({items, index, onIndex, onRead, playing, reduced, ring, controls}) {
  const surface = useRef(null);
  const latest = useRef(null);
  latest.current = {index, onIndex, playing, reduced, ring};

  useLayoutEffect(()=>{
    const stage = surface.current;
    const cards = [...stage.children];
    const count = cards.length;
    let current = latest.current.index;
    let position = current, goal = current, velocity = 0;
    let width = cards[current].offsetWidth, span=stage.clientWidth,height=stage.clientHeight;
    let blend=Number(latest.current.ring), transition=null;
    let frame = 0, last = 0, drag = null, blockClick = false;
    let wheelEnd, autoTimer, wheeling = false, hovering = false;
    let disposed = false, resumeAfter = 0;
    function paint(){
      // Keep the front pitch close to one cover, even for the eight-title ring.
      const filtered=count<=12;
      const naturalRadius=count*width*.165;
      const ringRadius=Math.min(span*.405,naturalRadius);
      const fit=ringRadius/naturalRadius;
      const stretch=filtered?Math.min(1.12/fit,2.5):Math.max(1,Math.min(3.8,count*width/span*.4));
      const size=filtered?Math.min(1.1,.84+.26*fit):.84;
      cards.forEach((card,i)=>{
        const d = distance(i-position,count);
        const n = Math.abs(d);
        if(blend===0&&n>=4.45){
          if(!card.hidden)card.hidden=true;
          return;
        }
        if(card.hidden)card.hidden=false;
        // Interpolate both projections around the same selected cover.
        const fan=Math.max(-4.43,Math.min(4.43,d));
        const focal=lensFor(span,height);
        const radius=radiusFor(width);
        const radians=d*2*Math.PI/count;
        const theta=2*Math.atan(stretch*Math.tan(radians/2));
        const depth=(1-Math.cos(theta))*.5;
        const x=Math.sin(theta)*ringRadius;
        const y=-.01-depth*.71;
        const scale=size*(1-depth*(filtered ? .39 : .56));
        const roll=Math.sin(theta)*5;
        const yaw=-Math.sin(theta)*(filtered?32:48);
        const camera=projection(focal,radius,-fan*pitch);
        const ringPose=`translate3d(${x}px,${y*width}px,0) perspective(950px) rotateZ(${roll}deg) rotateY(${yaw}deg) scale(${scale})`;
        if(blend===0)card.style.transform=camera;
        else if(blend===1)card.style.transform=ringPose;
        else{
          const poseA=new DOMMatrix(camera),poseB=new DOMMatrix(ringPose);
          const a=poseA.toFloat64Array(),b=poseB.toFloat64Array();
          const matrix=a.map((v,j)=>(1-blend)*v/a[15]+blend*b[j]/b[15]);
          card.style.transform="matrix3d("+matrix.join(",")+")";
        }
        card.style.zIndex=String(500+Math.round(n*20)*(blend>.5?-1:1));
        card.style.opacity=String(blend+(1-blend)*Math.max(0,Math.min(1,4.43-n)));
      });
      const next=wrap(Math.round(position),count);
      if(current!==next){
        current=next;
        latest.current.onIndex(next);
      }
    }
    const paused=()=>!latest.current.playing||latest.current.reduced||(hovering&&latest.current.ring);
    function schedule(){
      clearTimeout(autoTimer);
      if(paused()||drag||wheeling||disposed||frame)return;
      autoTimer=setTimeout(run,Math.max(0,resumeAfter-performance.now()));
    }
    function tick(now){
      frame=0;
      const dt=Math.min(.05,Math.max(0,(now-last)/1000));
      last=now;
      if(transition){
        const t=Math.min(1,(now-transition.start)/740);
        blend=transition.from+(Number(latest.current.ring)-transition.from)*(1-(1-t)**4);
        if(t>=1)transition=null;
      }
      const spin=now>=resumeAfter&&!paused()&&!drag&&!wheeling&&!transition&&position===goal;
      if(spin){
        velocity+=((latest.current.ring ? .32 : arcSpeed)-velocity)*(1-Math.exp(-dt*4));
        goal=position+=velocity*dt;
      }else if(!drag){
        const diff=position-goal;
        const rate=wheeling?22:12;
        const impulse=velocity+diff*rate;
        const decay=Math.exp(-rate*dt);
        position=goal+(diff+impulse*dt)*decay;
        velocity=(velocity-impulse*rate*dt)*decay;
        if(latest.current.reduced||(Math.abs(position-goal)<.0006&&Math.abs(velocity)<.008)){
          position=goal;velocity=0;
        }
      }
      paint();
      if(spin||transition||(!drag && position!==goal))frame=requestAnimationFrame(tick);
      else if(!drag)schedule();
    }
    function run(){
      clearTimeout(autoTimer);
      if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
    }
    function stopWheel(){clearTimeout(wheelEnd);wheeling=false;resumeAfter=performance.now()+2100}
    function step(dir){
      stopWheel();
      goal=Math.round(goal)+dir;
      run();
    }
    function select(i){
      stopWheel();
      goal=position+distance(i-position,count);
      goal=Math.round(goal);
      run();
    }
    function down(e){
      if(!e.isPrimary||e.button!==0)return;
      stopWheel();clearTimeout(autoTimer);
      const target=e.target.closest("button")||stage;
      target.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:e.clientX,x:e.clientX,time:e.timeStamp};
      velocity=0;goal=position;blockClick=false;
      stage.dataset.drag="true";
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id)return;
      const spacing=blend*width+(1-blend)*lensFor(span,height)*Math.tan(pitch*Math.PI/180);
      const dx=(drag.x-e.clientX)/spacing;
      const dt=Math.max(.004,(e.timeStamp-drag.time)/1000);
      position+=dx;
      velocity+=(dx/dt-velocity)*(1-Math.exp(-22*dt));
      blockClick ||= Math.abs(e.clientX-drag.start)>5;
      drag.x=e.clientX;drag.time=e.timeStamp;
      run();
    }
    function release(e){
      if(!drag||drag.id!==e.pointerId)return;
      const speed=velocity*Math.exp(-Math.max(0,e.timeStamp-drag.time)/80);
      velocity=blockClick&&e.type!=="pointercancel"?Math.max(-12,Math.min(12,speed)):0;
      drag=null;
      resumeAfter=performance.now()+2100;
      stage.dataset.drag="false";
      goal=Math.round(position+velocity*.19);
      run();
    }
    function wheel(e){
      if(e.ctrlKey||drag)return;
      e.preventDefault();
      clearTimeout(wheelEnd);
      const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
      const pixels=delta*(e.deltaMode===1?18:e.deltaMode===2?width:1);
      resumeAfter=performance.now()+2100;
      wheeling=true;
      goal+=Math.max(-1,Math.min(1,pixels/165));
      run();
      wheelEnd=setTimeout(()=>{wheeling=false;goal=Math.round(goal);run()},130);
    }
    function enter(e){
      if(e.target===stage&&hovering){leave();return}
      if(e.pointerType==="mouse" && e.target.closest("button") && !hovering){
        hovering=true;
        clearTimeout(autoTimer);
        if(latest.current.ring&&!drag&&position===goal){goal=Math.round(position);run()}
      }
    }
    function leave(){hovering=false;schedule()}
    const events={pointerdown:down,pointermove:move,pointerup:release,pointercancel:release,
      lostpointercapture:release,pointerover:enter,pointerleave:leave,wheel};
    Object.entries(events).forEach(([key,fn])=>stage.addEventListener(key,fn,{passive:key!=="wheel"}));
    const observer=new ResizeObserver(()=>{span=stage.clientWidth;height=stage.clientHeight;width=cards[0].offsetWidth||stage.querySelector("button:not([hidden])")?.offsetWidth||width;paint()});
    observer.observe(stage);
    controls.current={step,select,schedule,blocked:()=>blockClick,
      mode(){
        if(blend!==Number(latest.current.ring)){
          if(latest.current.reduced)blend=Number(latest.current.ring);
          else transition={from:blend,start:performance.now()};
        }
        if(!latest.current.ring&&!paused()&&!transition&&!drag&&!wheeling){
          velocity=arcSpeed;
        }else goal=Math.round(goal);
        run();
      }
    };
    paint();schedule();
    const visible=cards.filter(c=>!c.hidden).sort((a,b)=>Number(b.style.zIndex)-Number(a.style.zIndex));
    const intro=!latest.current.reduced&&animate(visible.map(c=>c.firstElementChild),{
      translateY:[52,0],scale:[.84,1],opacity:[0,1],duration:620,delay:stagger(43),ease:"out(4)"
    });
    return ()=>{
      disposed=true;
      intro?.cancel?.();
      clearTimeout(autoTimer);stopWheel();observer.disconnect();
      cancelAnimationFrame(frame);
      Object.entries(events).forEach(([key,fn])=>stage.removeEventListener(key,fn));
      controls.current=null;
    };
  },[items,controls]);
  useLayoutEffect(()=>{controls.current?.schedule()},[playing,reduced,controls]);
  useLayoutEffect(()=>controls.current?.mode(),[ring,reduced,playing,controls]);
  return <div className="arc-reel" ref={surface} role="group" aria-label="Drag covers or use the arrow keys">
    {items.map((item,i)=>
      <button type="button" key={item.id} tabIndex={i===index?0:-1}
        aria-label={(i===index?"Read ":"Select ")+item.title} aria-current={i===index?"true":undefined}
        onClick={e=>{
          if(e.detail&&controls.current?.blocked())return;
          if(i===index)onRead(item);else controls.current?.select(i);
        }}>
        <span><img style={{backgroundImage:"url("+thumbs[item.cover]+")",backgroundSize:"cover"}} src={Math.abs(distance(i-index,items.length))<=3 ? fast.previews[item.cover]||item.cover : thumbs[item.cover]||item.cover} fetchPriority={i===index?"high":"auto"} draggable="false" alt="" decoding="async"/></span>
      </button>)}
  </div>;
}
