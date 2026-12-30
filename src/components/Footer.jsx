import {useLayoutEffect,useRef,useState} from "react";
import {animate} from "animejs";
import {gsap} from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import {links} from "../data/content";
import "./footer.css";

gsap.registerPlugin(ScrollTrigger);

const socials=[
  ["Instagram","https://www.instagram.com/rajvardhan_jagtap_/"],
  ["LinkedIn",links.linkedin],["GitHub",links.github]
];

export default function Footer(){
  const root=useRef(null),face=useRef(null),timer=useRef(),motion=useRef([]);
  const [label,setLabel]=useState("Copy email");
  useLayoutEffect(()=>{
    const el=root.current, eyes=face.current.querySelector(".bud-eyes");
    const media=gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)",()=>{
      if(!CSS.supports("animation-timeline: view()")){
        const inner=el.querySelector(".end-inner");
        const travel=()=>Math.min(el.offsetHeight,window.innerHeight);
        gsap.fromTo(inner,{y:()=>-travel()*.87},{y:0,ease:"none",
          scrollTrigger:{trigger:el,start:"top bottom",end:()=>"+="+travel(),scrub:true,invalidateOnRefresh:true}
        });
      }
      const head=el.querySelector(".bud-head");
      const tilt=gsap.quickTo(head,"rotation",{duration:.68,ease:"power3.out"});
      const lean=gsap.quickTo(head,"xPercent",{duration:.55,ease:"power3.out"});
      const x=gsap.quickTo(eyes,"x",{duration:.35,ease:"power3.out"});
      const y=gsap.quickTo(eyes,"y",{duration:.35,ease:"power3.out"});
      function track(e){
        const r=face.current.getBoundingClientRect();
        const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
        const scale=r.width*.082/Math.max(80,Math.hypot(dx,dy));
        x(dx*scale);y(dy*scale);
        const direction=dx/Math.max(Math.hypot(dx,dy),r.width*.5);
        tilt(16*direction);lean(4*direction);
      }
      function reset(){x(0);y(0);tilt(0);lean(0)}
      el.addEventListener("pointermove",track);
      el.addEventListener("pointerleave",reset);
      return ()=>{

        el.removeEventListener("pointermove",track);
        el.removeEventListener("pointerleave",reset);
      };
    });
    return ()=>{
      media.revert();
      clearTimeout(timer.current);
      motion.current.forEach(a=>a.cancel());
    };
  },[]);
  function wink(){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    motion.current.forEach(a=>a.cancel());
    const flower=face.current;
    motion.current=[
      animate(flower.querySelector("img"),{rotate:[0,150],duration:1080,ease:"outBack"}),
      animate(flower.querySelector(".bud-bounce"),{translateY:["0%","5%","-16%","0%","-3%","0%"],scaleY:[1,.87,1.07,.94,1.03,1],duration:850,ease:"inOutSine"}),
      animate(flower.querySelector(".bud-eyes i:last-child"),{scaleY:[1,.08,.08,1],duration:520,ease:"inOutQuad"})
    ];
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(links.email);
      setLabel("Copied ✓");
      wink();
    }catch{
      const range=document.createRange();
      range.selectNodeContents(root.current.querySelector(".letter-address"));
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      setLabel("Select & copy");
    }
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>setLabel("Copy email"),2300);
  }
  return <footer className="endpaper" id="contact" ref={root}>
    <div className="end-inner">
      <div className="end-invite">
        <div>
          <a className="letter-title" href={"mailto:"+links.email} aria-label="Let’s talk by email">
            <b>Let’s talk<i aria-hidden="true">Say hello</i></b><span aria-hidden="true">↗</span>
          </a>
          <div className="letter-contact">
            <a className="letter-address" href={"mailto:"+links.email}>{links.email}</a>
            <button onClick={copy} aria-live="polite">{label}</button>
          </div>
        </div>
        <button className="bud" ref={face} onClick={wink} aria-label="Make the flower wink">
          <span className="bud-head"><span className="bud-bounce">
          <img src="/rj.svg" alt=""/>
          <span className="bud-eyes"><i/><i/></span>
          <span className="bud-smile"/>
          </span></span>
        </button>
      </div>
      <div className="end-index">
        <strong>Rajvardhan<br/>Jagtap</strong>
        <div><small>Explore</small>
          <a href="#projects">Projects</a><a href="#photography">Photography</a><a href="#beyond-work">Beyond work</a>
        </div>
        <div><small>Elsewhere</small>
          {socials.map(([name,url])=><a key={name} href={url} target="_blank" rel="noopener noreferrer">{name} ↗</a>)}
        </div>
        <a className="end-up" href="#top">Back to top ↑</a>
      </div>
    </div>
  </footer>
}
