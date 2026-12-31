import {useLayoutEffect, useRef} from "react";
import {gsap} from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const accents = ["#ffbc12","#513aff","#ff593a",null,"#ecf58e"];

export default function SectionReveal({index=0, photography=false}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const edge = ref.current;
    const outgoing = edge.previousElementSibling;
    const incoming = edge.nextElementSibling;
    const body = incoming.querySelector(".fade-in-section");
    const canvas = edge.firstElementChild;
    const ctx = canvas?.getContext("2d");
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const native = CSS.supports("animation-timeline: view()");
      let color, pixels, travel, progress = 0;
      function draw({progress:p}) {
        progress = p;
        if (!native && body) {
          body.style.translate = p===1 ? "" : "0 "+(p-1)*travel*.87+"px";
          if(photography) body.querySelector(".film").style.scale = String(1+.42*(1-p));
        }
        if (!ctx) return;
        ctx.clearRect(0,0,canvas.width,6);
        if(p===0 || p===1) return;
        // Transparent cells expose the live content underneath. Each square
        // switches once per pass, with a short accent phase on select cells.
        for(const {x,y,at,spark} of pixels) {
          if(p>=at) continue;
          ctx.fillStyle = spark && at-p<.105 ? accents[index] : color;
          ctx.fillRect(x,y,1,1);
        }
      }
      function syncColor(){
        color = getComputedStyle(outgoing).backgroundColor;
        draw({progress});
      }
      function layout(){
        travel = Math.min(incoming.offsetHeight,innerHeight);
        if(!ctx) return;
        const cols = Math.max(innerWidth<=700 ? 13 : 25, Math.ceil(edge.clientWidth*6/(travel*.48)));
        canvas.width = cols;
        canvas.height = 6;
        canvas.style.height = Math.ceil(edge.clientWidth*6/cols)+"px";
        let seed = 9143 + index*997;
        const random = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        pixels = Array.from({length:cols*6},(_,i)=>{
          const y = Math.floor(i/cols);
          return {x:i%cols,y,at:.04+(5-y)*.092+random()*.40,spark:random()<.30};
        });
        syncColor();
      }
      layout();
      const observer = new MutationObserver(syncColor);
      if(index===0 && ctx){
        observer.observe(outgoing,{attributes:true,attributeFilter:["class"]});
        outgoing.addEventListener("transitionend",syncColor);
      }
      ScrollTrigger.create({trigger:incoming,start:"top bottom",
        onRefresh:self=>{layout();draw(self)},onUpdate:draw,
        end:()=>"+="+Math.min(incoming.offsetHeight,innerHeight)});
      return ()=>{
        observer.disconnect();
        outgoing.removeEventListener("transitionend",syncColor);
        body?.style.removeProperty("translate");
        if(photography) body?.querySelector(".film")?.style.removeProperty("scale");
      };
    });
    return ()=>media.revert();
  },[index,photography]);
  return <div className="section-origin" aria-hidden="true" ref={ref}>
    {!photography && <canvas/>}
  </div>;
}
