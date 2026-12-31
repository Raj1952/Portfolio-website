import {useLayoutEffect, useRef} from "react";
import {ScrollTrigger} from "gsap/ScrollTrigger";

const sparks = ["#fc492e", "#ffb910", "#4934ff", "#b6a5ff", "#ff593a", "#ffdb26"];

export default function PixelSeam({index}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d", {alpha:false});
    if (!ctx) return;
    const before = canvas.previousElementSibling;
    const after = canvas.nextElementSibling;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let tiles, upper, lower, progress = 0;

    function paint(p) {
      progress = p;
      if (!tiles || reduced.matches) return;
      for (const {x,y,at,flash} of tiles) {
        const phase = p - at;
        ctx.fillStyle = phase < 0 ? upper : phase < flash ? sparks[index] : lower;
        ctx.fillRect(x,y,1,1);
      }
    }

    function colors() {
      upper = getComputedStyle(before).backgroundColor;
      lower = getComputedStyle(after).backgroundColor;
      paint(progress);
    }

    function layout() {
      const cols = Math.max(13, Math.round(6 * canvas.clientWidth / (canvas.clientHeight || 1)));
      if (reduced.matches) return;
      canvas.width = cols;
      canvas.height = 6;
      // Stable scatter keeps the same pattern when reversing or revisiting a section.
      let seed = 9143 + index * 997;
      const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
      tiles = Array.from({length:cols*6}, (_,i) => {
        const y = Math.floor(i/cols);
        const at = .04 + (5-y)*.09 + random()*.39;
        return {x:i%cols,y,at,flash:random()<.23 ? .085 : 0};
      });
      colors();
    }

    layout();
    const sync = self => paint(self.progress);
    const trigger = ScrollTrigger.create({
      trigger:canvas, start:"bottom bottom", end:"top top",
      onUpdate:sync, onRefresh:self => {layout();sync(self)}
    });
    const observer = new MutationObserver(colors);
    if (index === 0) {
      observer.observe(before,{attributes:true,attributeFilter:["class"]});
      before.addEventListener("transitionend",colors);
    }
    const refresh = () => ScrollTrigger.refresh();
    reduced.addEventListener("change",refresh);
    return () => {
      trigger.kill();
      observer.disconnect();
      before.removeEventListener("transitionend",colors);
      reduced.removeEventListener("change",refresh);
    };
  }, [index]);

  return <canvas ref={ref} className="pixel-seam" aria-hidden="true" />;
}
