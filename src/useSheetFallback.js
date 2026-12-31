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
    // Accordion and filter changes shift the next section's scroll coordinates.
    const refresh = gsap.delayedCall(.12, () => ScrollTrigger.refresh()).pause();
    const observer = new ResizeObserver(()=>refresh.restart(true));
    observer.observe(document.getElementById("main"));
    return ()=>{observer.disconnect();refresh.kill();media.revert()};
  },[]);
}
