import {useLayoutEffect, useRef} from "react";
import {gsap} from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const clamp = n => Math.max(0, Math.min(1,n));
const ease = n => n*n*(3-2*n);

export default function SectionReveal({index=0, shutter=false}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const marker = ref.current;
    const back = marker.previousElementSibling;
    const front = marker.nextElementSibling;
    const body = front.querySelector(".fade-in-section");
    const film = shutter && front.querySelector(".film");
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      let width, height, cols, cell, pattern, slack, inset;
      const syncColor = () => {marker.style.backgroundColor = getComputedStyle(back).backgroundColor};
      back.addEventListener("transitionend",syncColor);
      const observer = new MutationObserver(syncColor);
      if(index===0) observer.observe(back,{attributes:true,attributeFilter:["class"]});
      function layout() {
        syncColor();
        slack = Math.max(0,parseFloat(getComputedStyle(back).paddingBottom)-26);
        inset = parseFloat(getComputedStyle(front).paddingTop);
        width = marker.clientWidth;
        height = window.innerHeight;
        cols = Math.max(width < 701 ? 13 : 25, Math.ceil(width / (height*.085)));
        cell = width/cols;
        let seed = 9143 + index*997;
        pattern = Array.from({length:cols}, () => {
          seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
          return seed / 4294967296;
        });
      }
      function clear(){
        back.style.removeProperty("translate");
        marker.style.removeProperty("transform");
        body?.style.removeProperty("translate");
        front.style.removeProperty("clip-path");
        if(film) film.style.removeProperty("scale");
      }
      function draw({progress:p}) {
        if(p<=0 || p>=1) {clear();return}
        // The stationary marker keeps the scroll range independent of both layers.
        const overlap = Math.ceil(height*.46*p);
        back.style.translate = "0 "+Math.round(slack*ease(p))+"px";
        const depth = Math.min(overlap, height*.28);
        const release = 1-ease(clamp((p-.38)/.62));
        const exposed = shutter ? depth : Math.min(depth,6*cell);
        const lift = shutter ? 1-ease(clamp((p-.45)/.43)) : release;
        const band = Math.ceil(exposed*lift);
        marker.style.transform = "scaleY("+(band+2)+")";
        if(body) body.style.translate = "0 "+Math.max(0,band-inset+24)+"px";
        if(shutter){
          const rows = 7;
          const h = Math.ceil(band/rows);
          let path = "";
          for(let i=0;i<rows;i++){
            const open = ease(clamp((p-.055*(rows-1-i))/.67));
            const inset = Math.round(width*(1-open));
            const left = i%2 ? inset : 0;
            const right = i%2 ? width : width-inset;
            const top = Math.min(i*h,band);
            const bottom = Math.min((i+1)*h,band);
            path += 'M'+left+' '+top+'H'+right+'V'+(bottom+1)+'H'+left+'Z';
          }
          front.style.clipPath = 'path("'+path+'M0 '+band+'H'+width+'V100000H0Z")';
          if(film) film.style.scale = String(1+.06*release);
        } else {
          // Cut the actual section edge, so text and images emerge through the grid.
          let points = "0 100%";
          const extent = Math.min(6*cell,depth)*release;
          for(let i=0;i<cols;i++){
            const y = Math.min(band,Math.round(Math.round(pattern[i]*extent/cell)*cell));
            points += ", "+Math.round(i*cell)+"px "+y+"px, "+Math.round((i+1)*cell)+"px "+y+"px";
          }
          front.style.clipPath = "polygon("+points+",100% 100%)";
        }
      }
      layout();
      ScrollTrigger.create({trigger:front,start:"top bottom",end:"top top",
        onUpdate:draw,onRefresh:self=>{layout();draw(self)}});
      return () => {
        clear();
        observer.disconnect();
        back.removeEventListener("transitionend",syncColor);
      };
    });
    return () => media.revert();
  },[index,shutter]);
  return <div className="section-origin" aria-hidden="true" ref={ref}/>;
}
