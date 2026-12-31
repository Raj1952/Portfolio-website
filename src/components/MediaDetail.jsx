import {warmEssay,warm,retryImage} from "./warmMedia";
import fast from "../data/fast.json";
import {useState,useLayoutEffect,useRef,useEffect} from "react";
import {gsap} from "gsap";
import {orbitalAll} from "../data/orbitalMedia";
import {essays} from "../data/essays";
import "./Reader.css";

const read=()=>location.hash.startsWith("#log/")?location.hash.slice(5):"";
const categoryLabels={games:"Game",anime:"Anime",manga:"Manga"};
const safeHost=url=>{try{return new URL(url).hostname}catch{return url}};
export default function MediaDetail(){
 const [slug,setSlug]=useState(read);
 useEffect(()=>{
  const change=()=>setSlug(read());
  window.addEventListener("hashchange",change);
  return ()=>window.removeEventListener("hashchange",change);
 },[]);
 const index=orbitalAll.findIndex(item=>item.slug===slug);
 return index<0?null:<Reader key={slug} index={index}/>;
}
function Reader({index}){
 const item=orbitalAll[index],next=orbitalAll[(index+1)%orbitalAll.length];
 const {paragraphs,images,sources,preview,edition,format="Manga"}=essays[item.slug];
 const panel=useRef(null),zoom=useRef(null),meter=useRef(null);
 const [large,setLarge]=useState(null);
 const book=item.category==="manga";
 useLayoutEffect(()=>{
  const el=panel.current,root=document.documentElement,overflow=root.style.overflow;
  root.style.overflow="hidden";
  el.showModal();
  el.scrollTop=0;
  const media=gsap.matchMedia();
  media.add("(prefers-reduced-motion: no-preference)",()=>{
   const ctx=gsap.context(()=>{
    gsap.from(".folio-title > *",{y:22,opacity:0,duration:.58,stagger:.07,ease:"power3.out"});
    gsap.from(".folio-lead .folio-photo",{clipPath:"inset(0 0 100% 0)",duration:.82,ease:"power3.inOut"});
   },el);
   return ()=>ctx.revert();
  });
  return ()=>{media.revert();el.close();root.style.overflow=overflow};
 },[]);
 const photo=(src,i)=><button key={src} className="folio-photo" onPointerEnter={()=>warm(src)} aria-label={"Enlarge "+item.title+" image "+(i+1)}
  onClick={()=>{setLarge(src);zoom.current.showModal()}}>
  <img onError={retryImage} src={fast.previews[src]||src} style={{aspectRatio:fast.sizes?.[src]}} decoding="async" fetchPriority={i?"auto":"high"} alt={item.title+(book?" artwork":" still")+" "+(i+1)}/><span>＋</span>
 </button>;
 return <dialog className={"folio"+(book?" folio-book":"")} ref={panel} aria-labelledby="essay-title"
  onCancel={e=>{if(e.target===panel.current){e.preventDefault();location.hash="#orbit"}}}
  onScroll={e=>{const el=e.currentTarget;meter.current.style.transform="scaleX("+el.scrollTop/Math.max(1,el.scrollHeight-el.clientHeight)+")"}}>
  <div className="folio-bar"><a href="#orbit">← Story archive</a><a className="folio-mark" href="#beyond-work" aria-label="Back to portfolio"><img onError={retryImage} src="/rj.svg" width="32" height="32" alt=""/></a><span>{book?format:categoryLabels[item.category]||item.category}　{String(index+1).padStart(2,"0")} / {orbitalAll.length}</span><i ref={meter}/></div>
  <article>
   <div className="folio-lead">
    <div className="folio-title"><b>{item.title}</b><h1 id="essay-title">{item.description}</h1>
    <small>{item.date||"Game notes"}　·　Contains spoilers</small></div>
    {photo(images[0],0)}
   </div>
   <div className="folio-copy">{paragraphs[0]&&<p>{paragraphs[0]}</p>}{paragraphs[1]&&<p>{paragraphs[1]}</p>}</div>
   <div className="folio-break">
    {images.slice(1).map((src,i)=>photo(src,i+1))}
    {book&&<div className="folio-edition">
     <small>{format}　/　{item.slug==="oshi-no-ko"?"Volume 1 · Sample page":edition||"Volume 1"}</small>
     <h2>{item.title}</h2>
     <p>{item.slug==="mushoku-tensei"?"The manga adaptation of Rifujin na Magonote’s light novel. Read from right to left.":"Start at the top right. Follow the panels from right to left."}</p>
     {preview&&<a href={preview[1]} target="_blank" rel="noopener noreferrer">{preview[0]} ↗</a>}
    </div>}
   </div>
   <div className="folio-copy">{paragraphs.slice(2).map(p=><p key={p}>{p}</p>)}
   <details><summary>Image credits</summary>{item.slug==="detroit-become-human"?"From Raj’s original Detroit gallery.":sources.map((url,i)=><a key={url} target="_blank" rel="noopener noreferrer" href={url}>{i+1}. {safeHost(url)} ↗ </a>)}{book&&sources.length===1&&" • Archive cover"}</details></div>
   <a className="folio-next" onPointerEnter={()=>warmEssay(next.slug)} onFocus={()=>warmEssay(next.slug)} href={"/stories/"+next.slug} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();location.hash=next.href}}}><small>Read next　/　{next.title}</small><strong>{next.description} ↗</strong></a>
  </article>
  <dialog ref={zoom} className="folio-zoom" aria-label="Image viewer" onClick={()=>zoom.current.close()}>{large && <img onError={retryImage} key={large} src={large} style={{backgroundImage:"url("+fast.previews[large]+")",backgroundSize:"contain",backgroundRepeat:"no-repeat",backgroundPosition:"center"}}  alt={item.title}/> }<button>Close ×</button></dialog>
 </dialog>
}