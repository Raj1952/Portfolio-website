import Lenis from "lenis";
import "lenis/dist/lenis.css";
import {useLayoutEffect} from "react";
import {gsap} from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function useSheetFallback(){
  useLayoutEffect(()=>{
    const media=gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference) and (any-pointer: fine)",()=>{
      // Keep swipe inertia and nested readers native. Use GSAP's existing frame clock.
      const scroll=new Lenis({
        lerp:.135, syncTouch:false, autoRaf:false,
        prevent:node=>node.matches?.("dialog,[role=dialog],.library-scroll,.diary-scroll"),
        virtualScroll:()=>document.documentElement.style.overflow!=="hidden" &&
          document.body.style.overflow!=="hidden" && !document.querySelector("dialog[open]")
      });
      const frame=seconds=>scroll.raf(seconds*1000);
      gsap.ticker.add(frame);
      scroll.on("scroll",ScrollTrigger.update);
      return ()=>{gsap.ticker.remove(frame);scroll.destroy()};
    });
    return ()=>media.revert();
  },[]);
  useLayoutEffect(()=>{
    if(CSS.supports("animation-timeline: view()") && CSS.supports("timeline-scope: --about-in")) return;
    const media=gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)",()=>{
      const layers=[
        ["about",{rotation:-2}],
        ["experience",{xPercent:4}],
        ["projects",{scale:.9}],
        ["photography",{}],
        ["beyond-work",{scale:.94}]
      ];
      for(const [id,pose] of layers){
        const sheet=document.getElementById(id);
        const body=sheet.querySelector(".fade-in-section");
        gsap.set(sheet,{overflow:"hidden"});
        gsap.set(body,{transition:"none",opacity:1,transform:"none"});
        if(id==="photography"){
          const travel=()=>Math.min(innerHeight,sheet.offsetHeight);
          gsap.timeline({defaults:{ease:"none"},scrollTrigger:{
            trigger:sheet,start:"top bottom",end:()=>"+="+travel(),scrub:true,invalidateOnRefresh:true
          }}).fromTo(body,{y:()=>-.87*travel()},{y:0},0)
            .fromTo(sheet.querySelector(".film"),{scale:1.42},{scale:1},0);
          continue;
        }
        gsap.fromTo(body,{
          ...pose,y:()=>-Math.min(innerHeight*.34,body.offsetHeight*.46)
        },{
          y:0,xPercent:0,scale:1,rotation:0,ease:"sine.out",
          scrollTrigger:{trigger:sheet,start:"top bottom",end:"top 20%",scrub:true,invalidateOnRefresh:true}
        });
      }
      const observer=new ResizeObserver(()=>ScrollTrigger.refresh());
      observer.observe(document.getElementById("main"));
      return ()=>observer.disconnect();
    });
    return ()=>media.revert();
  },[]);
}
