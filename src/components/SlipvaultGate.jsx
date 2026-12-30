import {useLayoutEffect,useRef} from "react";
import {gsap} from "gsap";
import "../game/gate.css";

export default function SlipvaultGate({onClick}){
  const gate=useRef(null);
  useLayoutEffect(()=>{
    const button=gate.current;
    const media=gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)",()=>{
      const q=gsap.utils.selector(button);
      const runner=q(".gate-runner"),flower=q(".gate-petals"),orbit=q(".gate-orbit");
      const spin=gsap.to(orbit,{rotation:360,duration:16,ease:"none",repeat:-1});
      const burst=gsap.timeline({paused:true})
        .to(flower,{rotation:-22,scaleX:.82,scaleY:1.12,duration:.19,ease:"power2.in"})
        .to(flower,{rotation:180,scaleX:1,scaleY:1,duration:.85,ease:"back.out(1.65)"})
        .fromTo(runner,{x:0,y:0,scale:.25,opacity:0},{x:52,y:-13,scale:1,opacity:1,duration:.29,ease:"power3.out"},"<")
        .fromTo(q(".gate-pixel"),{x:8,y:0,opacity:1,scale:1},{
          x:i=>38+i*5,y:i=>[-20,8,-9,13,-18,2][i],scale:.1,opacity:0,
          duration:.48,stagger:.035,ease:"power2.out"
        },"<")
        .to(runner,{x:68,y:9,duration:.26,ease:"power2.in"},.48)
        .to(runner,{scaleX:1.24,scaleY:.7,duration:.085},.71)
        .to(runner,{scaleX:-1,scaleY:1,y:-4,x:62,duration:.23,ease:"back.out(2)"})
        .to(runner,{x:0,y:0,scaleX:-.2,scaleY:.2,opacity:0,duration:.29,ease:"power3.in"},"+=.45")
        .to(flower,{rotation:360,duration:.65,ease:"power4.out"},"-=.06");
      function invite(){
        if(!document.hidden&&!document.querySelector("dialog[open]")&&!burst.isActive())burst.restart();
      }
      burst.set(flower,{rotation:0});
      const loop=gsap.timeline({repeat:-1,delay:1.1}).call(invite).to({},{duration:8});
      const enter=()=>{invite();gsap.to(spin,{timeScale:3,duration:.4,overwrite:true})};
      const leave=()=>gsap.to(spin,{timeScale:1,duration:.7,overwrite:true});
      button.addEventListener("pointerenter",enter);
      button.addEventListener("pointerleave",leave);
      button.addEventListener("focus",enter);
      button.addEventListener("blur",leave);
      return ()=>{
        loop.kill();gsap.killTweensOf(spin);
        button.removeEventListener("pointerenter",enter);
        button.removeEventListener("pointerleave",leave);
        button.removeEventListener("focus",enter);
        button.removeEventListener("blur",leave);
      };
    });
    return ()=>media.revert();
  },[]);
  return <button ref={gate} className="dash-gate" aria-label="Play Slipvault" onClick={onClick}>
    <span aria-hidden="true" className="gate-track"><svg className="gate-orbit" viewBox="0 0 100 100">
      <defs><path id="slip-path" d="M50 11a39 39 0 1 1 0 78a39 39 0 1 1 0-78"/></defs>
      <text><textPath href="#slip-path" textLength="245" lengthAdjust="spacing">PLAY SLIPVAULT • PLAY SLIPVAULT • </textPath></text>
    </svg></span>
    <svg aria-hidden="true" className="gate-runner" viewBox="0 0 16 17" shapeRendering="crispEdges">
      <path fill="#19171b" d="M3 0h2v3h7V0h2v12h-2v3h2v2h-4v-4H7v4H3v-2h2v-3H3z"/>
      <path fill="#ffda25" d="M6 5h2v2H6zm5 0h2v2h-2zM7 8h2v1H7zm3 0h2v1h-2z"/>
      <path fill="#ff4224" d="M3 10h11v2H3zM1 11h3v2H1zm-1 2h2v2H0z"/>
    </svg>
    {Array.from({length:6},(_,i)=><i key={i} className="gate-pixel" aria-hidden="true"/>)}
    <span className="gate-petals" aria-hidden="true"/>
  </button>;
}
