import { useEffect, useRef } from "react";
import * as T from "three";

import {buildStudy} from "./studyModels";
import {projects} from "../data/content";

export default function Study({ index }) {
  const surface = useRef(null);
  const active = useRef(index);
  active.current = index;

  useEffect(() => {
    const canvas = surface.current;
    let renderer;
    try { renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true}); }
    catch { return; }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32,1,.1,50);
    camera.position.z=6.5;
    const object = new T.Group();
    scene.add(object);
    const sun=new T.DirectionalLight(0xffffff,2.2);
    sun.position.set(-3,5,6);
    scene.add(sun,new T.HemisphereLight(0xfffaff,0xaca6db,1.75));
    const shapes=new Map();
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    let frame, current=-1, previous=0, elapsed=0, x=0, y=0, visible=false;
    function draw(time){
      const dt=Math.min(.05,(time-previous)/1000);
      previous=time;
      if(current!==active.current){
        current=active.current;
        if(!shapes.has(current))shapes.set(current,buildStudy(projects[current].id));
        object.clear();
        object.add(shapes.get(current));
        elapsed=0;
        object.scale.setScalar(media.matches?1:.83);
      }
      if(!media.matches){
        object.scale.setScalar(T.MathUtils.damp(object.scale.x,1,10,dt));
        elapsed+=dt;
        object.rotation.x=T.MathUtils.damp(object.rotation.x,(current===4?.49:.16)+y*.33,6,dt);
        object.rotation.y=T.MathUtils.damp(object.rotation.y,x*.48+.26*Math.sin(elapsed*.85),6,dt);
      } else object.rotation.set(current===4?.49:.16,-.18,0);
      shapes.get(current).userData.tick(media.matches?.6:elapsed);
      renderer.render(scene,camera);
      if(!canvas.classList.contains("rendered")) canvas.classList.add("rendered");
      if(visible&&!media.matches)frame=requestAnimationFrame(draw);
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
    function refresh(){
      cancelAnimationFrame(frame);
      if(visible&&!covered)frame=requestAnimationFrame(draw);
    }
    const resize=new ResizeObserver(()=>{
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const ratio=Math.min(devicePixelRatio,1.25);
      if(!w||!h)return;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
        renderer.setSize(w,h,false);
      refresh();
    });
    // Prepare one frame before the study enters the viewport. The regular
    // observer alone starts continuous rendering.
    const prepare=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      prepare.disconnect();
      if(!visible && !covered && current===-1) draw(performance.now());
    },{rootMargin:"750px 0px"});
    prepare.observe(canvas);
    const view=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()});
    function move(e){
      const rect=canvas.getBoundingClientRect();
      x=2*(e.clientX-rect.left)/rect.width-1;
      y=2*(e.clientY-rect.top)/rect.height-1;
    }
    function reset(){x=y=0}
    const change=new MutationObserver(refresh);
    change.observe(canvas,{attributes:true,attributeFilter:["data-index"]});
    resize.observe(canvas);
    view.observe(canvas);
    media.addEventListener("change",refresh);
    canvas.addEventListener("pointermove",move);
    canvas.addEventListener("pointerleave",reset);
    return ()=>{
      cancelAnimationFrame(frame);
      prepare.disconnect();resize.disconnect();view.disconnect();change.disconnect();
      canvas.removeEventListener("pointermove",move);
      canvas.removeEventListener("pointerleave",reset);
      media.removeEventListener("change",refresh);
      const resources=new Set();
      shapes.forEach(model=>model.traverse(item=>{
        if(item.geometry)resources.add(item.geometry);
        if(item.material)resources.add(item.material);
      }));
      resources.forEach(resource=>resource.dispose());
      overlays.disconnect();renderer.dispose();
    };
  },[]);
  return <canvas aria-hidden="true" data-index={index} ref={surface}/>;
}
