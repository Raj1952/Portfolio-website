import {warm,retryImage} from "./warmMedia";
import frames from "../data/frameList.json";
import fast from "../data/fast.json";
import { useRef, useState, useEffect } from "react";
import FadeInSection from "./FadeInSection";
import { photos } from "../data/content";

const captions = ["Fireworks", "Gold ornament", "Performers on stage", "Palm trees", "Chandeliers", "Birds over clouds", "Sunset through palms", "Lanterns", "Ganesha in shadow", "Sunlit clouds", "Festival lights", "Arched window"];


export default function Photography() {
  const drag=useRef(null);
  const moved=useRef(false);
  const dialog = useRef(null);
  const [viewing,setViewing]=useState(false);
  const [index, setIndex] = useState(0);
  useEffect(()=>{
    const io=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      io.disconnect();
      frames.slice(0,innerWidth<680 ? 4 : 12).forEach(([id])=>warm(devicePixelRatio>1.3 || innerWidth>1550 ? "/proofs/"+id+".webp" : fast.previews["/proofs/"+id+".webp"]));
    },{rootMargin:"800px"});
    io.observe(document.getElementById("photography"));
    return ()=>io.disconnect();
  },[]);
  const move = step => setIndex(i=>(i+step+photos.length)%photos.length);
  return <section id="photography">
    <FadeInSection>
      <div className="photo-heading">
        <h2 className="section-title" data-platform>Photography</h2>
        <a href="#art">Full collection ↗</a>
      </div>
      <div className="film" role="group" aria-label="Photo carousel"
        onKeyDown={e=>{
          if(e.key==="ArrowLeft")move(-1);
          if(e.key==="ArrowRight")move(1);
        }}
        onPointerDown={e=>{
          drag.current=e.clientX;
          moved.current=false;
          e.target.setPointerCapture(e.pointerId);
        }}
        onPointerUp={e=>{
          if(drag.current===null)return;
          const dx=e.clientX-drag.current;
          if(Math.abs(dx)>35){moved.current=true;move(dx<0?1:-1)}
          drag.current=null;
        }} onPointerCancel={()=>drag.current=null}>
        {photos.map((photo,i)=>{
          const pos=(i-index+photos.length*1.5)%photos.length-photos.length/2;
          return <button key={photo.src} aria-hidden={pos!==0} tabIndex={pos===0?0:-1}
            style={{"--offset":pos,"--depth":Math.abs(pos),zIndex:10-Math.abs(pos)}}
            onClick={e=>{
              if(e.detail && moved.current)return;
              if(pos)setIndex(i);
              else {setViewing(true);dialog.current.showModal();}
            }}>
            <img onError={retryImage} draggable="false" loading="lazy" src={"/film/"+i+".webp"} alt={captions[i]}/>
          </button>
        })}
      </div>
      <div className="film-controls">
        <button onClick={()=>move(-1)} aria-label="Previous frame">←</button>
        <span aria-live="polite">{String(index+1).padStart(2,"0")} / {photos.length} · {captions[index]}</span>
        <button onClick={()=>move(1)} aria-label="Next frame">→</button>
      </div>
      <dialog className="viewer" ref={dialog} onClose={()=>setViewing(false)} aria-label="Photo viewer" onKeyDown={e=>{
        if(e.key==="ArrowRight") move(1);
        if(e.key==="ArrowLeft") move(-1);
      }} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
        <button className="dismiss" onClick={()=>dialog.current.close()} aria-label="Close photograph">×</button>
        {viewing && <img onError={retryImage} src={photos[index].src} alt={captions[index]}/>}
        <div><button aria-label="Previous photograph" onClick={()=>move(-1)}>←</button>
          <span aria-live="polite">{index+1} / {photos.length}</span>
          <button aria-label="Next photograph" onClick={()=>move(1)}>→</button>
        </div>
      </dialog>
    </FadeInSection>
  </section>;
}
