import {warm,retryImage} from "./warmMedia";
import fast from "../data/fast.json";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import proofs from "../data/proofs.json";
import frames from "../data/frameList.json";
import "./collection.css";

const images=frames.map(([id,name,category])=>({id,name,category,...proofs[id]}));
const categories=["All","Nature","Street","Skies","After dark"];
const pad=n=>String(n).padStart(2,"0");
const preview=photo=>"/proofs/"+photo.id+".webp";

// Choose breaks across the whole sequence instead of leaving a giant orphan
// on the last line. Every row is justified using the original aspect ratios.
function compose(photos,width,compact){
  const gap=width<680?5:10;
  const target=width<680?width/(compact?3:1.64):Math.min(540,width/(compact?6.8:3.65));
  const cost=[0],ends=[];
  for(let i=1;i<=photos.length;i++){
    cost[i]=Infinity;
    let ratio=0;
    for(let j=i-1;j>=Math.max(0,i-12);j--){
      ratio+=photos[j].width/photos[j].height;
      const height=(width-gap*(i-j-1))/ratio;
      const penalty=Math.log(height/target)**2;
      if(cost[j]+penalty<cost[i]){
        cost[i]=cost[j]+penalty;
        ends[i]=j;
      }
    }
  }
  const rows=[];
  for(let i=photos.length;i>0;i=ends[i])rows.unshift(photos.slice(ends[i],i));
  return rows;
}

function Collection({onClose}){
  const dialog=useRef(null),wall=useRef(null),scroll=useRef(null);
  const previous=useRef(null),close=useRef(null),touch=useRef(null);
  const [filter,setFilter]=useState("All");
  const [compact,setCompact]=useState(false);
  const [width,setWidth]=useState(window.innerWidth);
  const [selection,setSelection]=useState(null);
  const [zoom,setZoom]=useState(false);
  const photos=useMemo(()=>images.filter(p=>
    filter==="All"||p.category===filter),[filter]);
  const rows=useMemo(()=>compose(photos,width,compact),[photos,width,compact]);
  const active=selection?.photos[selection.index];
  useEffect(()=>{
    if(!selection)return;
    const {photos,index}=selection;
    for(const i of [-1,1])warm(photos[(index+i+photos.length)%photos.length].src);
  },[selection]);

  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    const observer=new ResizeObserver(([entry])=>{
      if(entry.contentRect.width)setWidth(entry.contentRect.width);
    });
    observer.observe(wall.current);
    return ()=>{observer.disconnect();el.close()};
  },[]);
  useEffect(()=>{
    if(selection)close.current?.focus({preventScroll:true});
    else previous.current?.focus({preventScroll:true});
  },[!!selection]);
  function step(by){
    setZoom(false);
    setSelection(s=>({...s,index:(s.index+by+s.photos.length)%s.photos.length}));
  }
  function leave(){
    if(zoom)setZoom(false);
    else if(selection)setSelection(null);
    else onClose();
  }
  function choose(category){
    setFilter(category);
    scroll.current.scrollTop=0;
  }
  return <dialog className="photo-diary" ref={dialog} aria-label="Photo diary"
    onCancel={e=>{e.preventDefault();leave()}}
    onKeyDown={e=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();leave();return}
      if(!selection||zoom)return;
      if(e.key==="ArrowLeft")step(-1);
      if(e.key==="ArrowRight")step(1);
    }}>
    <div className="diary-scroll" ref={scroll} inert={!!selection}>
      <header className="diary-bar">
        <button onClick={onClose} aria-label="Back to photography"><span>←</span> Back</button>
        <a href="#photography" aria-label="Rajvardhan Jagtap photography"><img onError={retryImage} width="38" height="38" src="/rj.svg" alt=""/></a>
      </header>
      <div className="diary-heading">
        <h1>Photo diary<sup>({pad(photos.length)})</sup></h1>
        <p>Things I stopped walking for.<br/><em>Rajvardhan Jagtap</em></p>
      </div>
      <div className="diary-controls">
        <div role="group" aria-label="Filter photos">
          {categories.map(c=><button key={c} aria-pressed={filter===c} onClick={()=>choose(c)}>
            {c}
          </button>)}
        </div>
        <button className="density" aria-label={compact?"Larger photos":"More photos per row"} aria-pressed={compact} onClick={()=>setCompact(!compact)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            {compact?<path d="M1 1h10v10H1zM13 1h10v10H13zM1 13h10v10H1zM13 13h10v10H13z"/>:
              Array.from({length:9},(_,i)=><rect key={i} x={i%3*8+1} y={Math.floor(i/3)*8+1} width="6" height="6"/>)}
          </svg>
        </button>
      </div>
      <div className="diary-wall" ref={wall} key="wall">
        {rows.map((row,r)=><div key={row[0].id} className="diary-row" style={{"--row":Math.min(r,3)}}>
          {row.map(photo=><article className="diary-shot" key={photo.id} style={{flex:photo.width/photo.height}}>
            <button className="open-shot" onPointerEnter={()=>warm(photo.src)} onFocus={()=>warm(photo.src)} aria-label={"View "+photo.name} onClick={e=>{
              previous.current=e.currentTarget;
              setSelection({photos,index:photos.indexOf(photo)});
            }}>
              <img onError={retryImage} alt={photo.name} width={photo.width} height={photo.height} src={fast.previews[preview(photo)]||preview(photo)}
                srcSet={fast.previews[preview(photo)] && photo.width>520
                  ? `${fast.previews[preview(photo)]} ${Math.round(Math.min(520,580*photo.width/photo.height))}w, ${preview(photo)} ${photo.width}w`
                  : undefined}
                sizes={Math.ceil(width*(photo.width/photo.height)/row.reduce((n,p)=>n+p.width/p.height,0))+"px"}
                loading={r<4?"eager":"lazy"} decoding="async"/>
              <span>{photo.name} ↗</span>
            </button>
          </article>)}
        </div>)}
      </div>
      {photos.length>0&&<footer className="diary-end">
        <span>Thanks for looking.</span>
        <button onClick={()=>{scroll.current.scrollTop=0}}>Back to top ↑</button>
      </footer>}
    </div>
    {active&&<div className="diary-focus" role="group" aria-label="Full size photo">
      <header>
        <button ref={close} onClick={()=>{setZoom(false);setSelection(null)}} aria-label="Close photo">×</button>
        <span>{pad(selection.index+1)} / {selection.photos.length}</span>
      </header>
      <div className={"photo-plane"+(zoom?" zoomed":"")} key={active.id}
        onTouchStart={e=>{touch.current=e.touches[0]}}
        onTouchEnd={e=>{
          if(zoom||!touch.current)return;
          const dx=e.changedTouches[0].clientX-touch.current.clientX;
          const dy=e.changedTouches[0].clientY-touch.current.clientY;
          if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx<0?1:-1);
        }}>
        <button onClick={event=>{
          const plane=event.currentTarget.parentElement;
          const rect=plane.getBoundingClientRect();
          const x=event.detail?event.clientX-rect.left:rect.width/2;
          const y=event.detail?event.clientY-rect.top:rect.height/2;
          setZoom(!zoom);
          requestAnimationFrame(()=>plane.scrollTo(zoom?0:2*x-rect.width/2,zoom?0:2*y-rect.height/2));
        }} aria-label={zoom?"Zoom out":"Zoom in"}>
          <img onError={retryImage} src={active.src} alt={active.name}/>
        </button>
      </div>
      <footer>
        <button onClick={()=>step(-1)} aria-label="Previous photo">←</button>
        <h2 aria-live="polite">{active.name}</h2>
        <button onClick={()=>step(1)} aria-label="Next photo">→</button>
      </footer>
    </div>}
  </dialog>;
}
export default function PhotographyCollection({active,onClose}){
  return active?<Collection onClose={onClose}/>:null;
}
