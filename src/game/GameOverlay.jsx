import {useEffect,useRef} from "react";
import "./dash.css";
import "./entry.css";

export default function GameOverlay({origin,onQuit}){
 const opened=useRef(performance.now());
 const dialog=useRef(null),frame=useRef(null);
 useEffect(()=>{
  const el=dialog.current,root=document.documentElement,previous=root.style.overflow;
  root.style.overflow="hidden";
  el.showModal();
  function message(e){
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow)return;
   if(e.data==="vault-close")el.close();
   if(e.data==="vault-full")toggleFull();
   if(e.data==="vault-start"&&!document.fullscreenElement&&document.fullscreenEnabled)toggleFull();
  }
  function toggleFull(){
   if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
   else root.requestFullscreen?.().catch(()=>{});
  }
  window.addEventListener("message",message);
  return ()=>{
   window.removeEventListener("message",message);
   root.style.overflow=previous;
   el.close();
  }
 },[]);
 return <dialog ref={dialog} className="vault-entry" style={{"--ox":origin.x+"px","--oy":origin.y+"px"}}
  onClose={e=>{
   if(e.target.open)return;
   if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
   onQuit()
  }}>
  <iframe title="Slipvault" src="/slipvault.html" ref={frame} allow="fullscreen"
    onLoad={e=>{const frame=e.currentTarget;
    const delay=matchMedia("(prefers-reduced-motion: reduce)").matches?0:Math.max(0,460-performance.now()+opened.current);
    setTimeout(()=>{
      if(!frame.isConnected)return;
      frame.classList.add("loaded");
      frame.contentWindow.postMessage("vault-ready",location.origin);
      frame.contentWindow.focus();
    },delay)}}/>
  <i aria-hidden="true"/>
 </dialog>
}