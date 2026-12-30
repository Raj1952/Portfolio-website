import thumbs from "../data/thumbs.json";
import fast from "../data/fast.json";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {animate,stagger} from "animejs";
import ArchiveFlight from "./ArchiveFlight";
import ArchiveReel from "./ArchiveReel";
import {orbitalAll,orbitalHighlights} from "../data/orbitalMedia";

const featured=new Set(orbitalHighlights.map(item=>item.id));
const groups={
  All:[...orbitalHighlights,...orbitalAll.filter(item=>!featured.has(item.id))],
  Games:orbitalAll.filter(item=>item.category==="games"),
  Anime:orbitalAll.filter(item=>item.category==="anime"),
  Manga:orbitalAll.filter(item=>item.category==="manga")
};
const pad=value=>String(value).padStart(2,"0");
const labels={games:"Game",anime:"Anime",manga:"Manga"};
const motion=window.matchMedia("(prefers-reduced-motion: reduce)");

function Arrow({back=false}){
  return <svg aria-hidden="true" viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8"
    style={{transform:back?"rotate(180deg)":undefined}}><path d="M3 16h25M17 5l11 11-11 11"/></svg>
}

export default function OrbitalArchive({onClose,bookmark}){
  const [flight,setFlight]=useState(()=>!!bookmark.current.flight&&!motion.matches);
  const [filter,setFilter]=useState(bookmark.current.filter);
  const [index,setIndex]=useState(bookmark.current.index);
  const [ring,setRing]=useState(bookmark.current.ring||false);
  const [grid,setGrid]=useState(bookmark.current.grid);
  const [reduced,setReduced]=useState(motion.matches);
  const [playing,setPlaying]=useState(!motion.matches);
  const [query,setQuery]=useState("");
  const dialog=useRef(null),controls=useRef(null),content=useRef(null);
  const items=groups[filter],active=items[index];
  const matches=items.filter(item=>item.title.toLowerCase().includes(query.trim().toLowerCase()));
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    const change=()=>{if(motion.matches)setFlight(false);setReduced(motion.matches);setPlaying(false)};
    motion.addEventListener("change",change);
    return ()=>{el.close();motion.removeEventListener("change",change)};
  },[]);
  useEffect(()=>{
    bookmark.current={filter,index,grid,ring};
  },[filter,index,grid,ring,bookmark]);
  useLayoutEffect(()=>{
    const el=content.current;
    el.scrollTop=0;
    if(reduced)return;
    const targets=grid?[...el.querySelectorAll(".arc-tile")].slice(0,12):el.querySelectorAll(".arc-headline");
    const anim=animate(targets,{opacity:[0,1],translateY:[grid?25:12,0],duration:440,delay:stagger(28),ease:"out(3)"});
    return ()=>anim.cancel();
  },[grid,filter,reduced]);
  function changeGroup(key){
    if(key===filter)return;
    const retained=groups[key].findIndex(item=>item.id===active.id);
    setFilter(key);setIndex(Math.max(0,retained));setQuery("");
  }
  function read(item){
    bookmark.current={filter,index:items.indexOf(item),grid,ring};
    window.location.hash=item.href;
  }
  function handleKeys(e){
    if(flight){if(e.key!=="Tab"){e.preventDefault();setFlight(false)}return}
    if(e.target.tagName==="INPUT"||grid)return;
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
      e.preventDefault();
      controls.current?.step(e.key==="ArrowRight"?1:-1);
    }
    if(e.key==="Home"||e.key==="End"){
      e.preventDefault();controls.current?.select(e.key==="Home"?0:items.length-1);
    }
  }

  return <dialog ref={dialog} className="archive" data-category={filter} aria-label="Story archive"
    onCancel={e=>{e.preventDefault();onClose()}} onKeyDown={handleKeys}>
    <header inert={flight} className="arc-bar">
      <button className="arc-back" onClick={onClose} aria-label="Back to Beyond Work"><Arrow back/> Back</button>
      <div className="arc-tabs" role="group" aria-label="Archive category">
        {Object.keys(groups).map(key=>
          <button key={key} onClick={()=>changeGroup(key)} aria-pressed={filter===key}>{key}</button>)}
      </div>
      <div className="arc-views">
      {!grid&&<button className="arc-switch" onClick={()=>setRing(!ring)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7">
          {ring?<path d="M2 15Q12 4 22 15M3 19Q12 9 21 19"/>:<><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-24 12 12)"/><circle cx="12" cy="12" r="2" fill="currentColor"/></>}
        </svg>{ring?"Arc":"Ring"}
      </button>}
      <button className="arc-switch" onClick={()=>{setGrid(!grid);setQuery("")}}>
        <svg viewBox="0 0 20 20" aria-hidden="true" width="18" height="18" fill="currentColor">
          {grid?<path d="M0 4h4v12H0zM6 2h8v16H6zM16 4h4v12h-4z"/>:<path d="M1 1h8v8H1zM11 1h8v8h-8zM1 11h8v8H1zM11 11h8v8h-8z"/>}
        </svg>{grid?(ring?"Ring":"Arc"):"Grid"}
      </button>
      </div>
    </header>
    <div inert={flight} ref={content} className={grid?"arc-library":ring?"arc-scene in-ring":"arc-scene"}>
      <h1 className="arc-headline">Story <span>archive</span></h1>
      {grid?<div className="arc-catalogue">
        <input type="search" aria-label="Search titles" placeholder="Search titles" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div className="arc-grid">
          {matches.map(item=><button className="arc-tile" key={item.id} onClick={()=>read(item)}>
            <img src={fast.previews[item.cover]||item.cover} style={{backgroundImage:"url("+thumbs[item.cover]+")",backgroundSize:"cover"}} alt="" loading="lazy"/><small>{labels[item.category]}</small>{item.title}
          </button>)}
        </div>
        {!matches.length&&<p>No matching titles. <button onClick={()=>setQuery("")}>Clear search</button></p>}
      </div>:<>
        <ArchiveReel key={filter} items={items} index={index} onIndex={setIndex} onRead={read}
          ring={ring} playing={playing&&!flight} reduced={reduced} controls={controls}/>
        <div className="arc-transport">
          <button aria-label="Previous cover" onClick={()=>controls.current?.step(-1)}><Arrow back/></button>
          <span>{pad(index+1)} <i>/</i> {pad(items.length)}</span>
          <button aria-label="Next cover" onClick={()=>controls.current?.step(1)}><Arrow/></button>
        </div>
        <footer className="arc-caption">
          <div className="arc-caption-copy" key={active.id} aria-live={playing?"off":"polite"}>
            <small><i/>{labels[active.category]} · {active.date}</small>
            <h2>{active.title}</h2>
            <p>{active.description}</p>
          </div>
          <div className="arc-actions">
            {!reduced&&<button className="arc-play" aria-label={playing?"Pause autoplay":"Start autoplay"}
              onClick={()=>setPlaying(!playing)}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d={playing?"M3 2h3v12H3zM10 2h3v12h-3z":"M3 1l11 7-11 7z"}/>
              </svg>
            </button>}
            <button className="arc-read" onClick={()=>read(active)}>Read essay <Arrow/></button>
          </div>
        </footer>
      </>}
    </div>
    {flight && <ArchiveFlight items={items} index={index} finish={()=>setFlight(false)}/>}
  </dialog>
}
