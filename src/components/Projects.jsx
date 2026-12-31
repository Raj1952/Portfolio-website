import { lazy, Suspense, useEffect, useState, useRef } from "react";
import FadeInSection from "./FadeInSection.jsx";
const Study = lazy(()=>import("./Study"));
import { projects } from "../data/content.js";

const FILTERS = ["All", "ML & AI", "Computer vision", "Systems", "Games"];

function ProjectLinks({project,onPlay}) {
 const {name,website,writeup,github}=project;
 const links=[[website,"Live site"],[writeup,"Write-up"],[github,github==="https://github.com/Raj1952"?"GitHub profile":"GitHub"]];
 return <div className="project-links">
   {project.id==="slipvault" && <button type="button" className="play-project" onClick={onPlay}>Play Slipvault <span aria-hidden="true">→</span></button>}
   {links.map(([url,label])=>url &&
   <a key={label} href={url} target="_blank" rel="noopener noreferrer"
      aria-label={name+" — "+label+" (opens in new tab)"}>{label} ↗</a>)}</div>;
}

export default function Projects({onPlay}) {
  const [filter,setFilter]=useState("All");
  const [selected,setSelected]=useState(null);
  const [preview,setPreview]=useState(projects[0]);
  const dialog=useRef(null);
  const hoverTimer=useRef();
  const lastScroll = useRef(-Infinity);
  useEffect(()=>{
    const markScroll=()=>{lastScroll.current=performance.now()};
    window.addEventListener("scroll",markScroll,{passive:true});
    return ()=>window.removeEventListener("scroll",markScroll);
  },[]);
  function cancelHover(){ clearTimeout(hoverTimer.current) }
  useEffect(()=>()=>clearTimeout(hoverTimer.current),[]);
  function previewOnHover(event, project){
    cancelHover();
    // Avoid constructing a new 3D model for every row that passes under
    // a stationary pointer during a fast scroll.
    if(event.pointerType!=="touch" && project!==preview)
      hoverTimer.current=setTimeout(function settle(){
        const remaining=120-(performance.now()-lastScroll.current);
        if(remaining>0) hoverTimer.current=setTimeout(settle,remaining);
        else setPreview(project);
      },75);
  }
  const visible=projects.filter(p=>filter==="All"||p.category===filter);
  const index=projects.indexOf(preview);
  function stepPreview(direction){
    const i=visible.indexOf(preview);
    setPreview(visible[(i+direction+visible.length)%visible.length]);
  }
  useEffect(()=>{
    if(selected) dialog.current?.showModal();
  },[selected]);

  return (<section id="projects">
    <FadeInSection>
      <div className="work-head">
        <h2 className="section-title" data-platform>Selected work</h2>
      </div>
      <div className="work-index">
        <div className="study-stage">
        <button className="study" onClick={()=>setSelected(preview)} aria-label={"Open "+preview.name}>
          <Suspense fallback={null}><Study index={index}/></Suspense>
          <span className="study-label">0{index+1} / {preview.category}</span>
          <span className="study-stack">{["Reviews → Launch forecast","Match results → Final bracket","Image → Breed & health","Debt vs. income → Decision","Peak hours → Local demand","Prompt → API → Response","Dash → Turn → Collect"][index]}</span>
        </button>
        {visible.length>1 && <div className="study-nav">
          <button aria-label="Previous project animation" onClick={()=>stepPreview(-1)}>←</button>
          <strong aria-live="polite">{preview.name}</strong>
          <button aria-label="Next project animation" onClick={()=>stepPreview(1)}>→</button>
        </div>}
        </div>
        <div className="directory">
          <div className="cs-filters" role="group" aria-label="Filter projects">
            {FILTERS.map(f=><button key={f} type="button" aria-pressed={filter===f}
              className={"cs-filter"+(filter===f?" is-on":"")}
              onClick={()=>{setFilter(f);setPreview(projects.find(p=>f==="All"||p.category===f))}}>{f}</button>)}
          </div>
          {visible.map(p=><div className="project-entry" key={p.id}><button className="project-line" data-platform
            data-current={p===preview} onPointerEnter={event=>previewOnHover(event,p)}
            onPointerLeave={cancelHover} onPointerCancel={cancelHover}
            onFocus={()=>{cancelHover();setPreview(p)}}
            onClick={()=>setSelected(p)}>
            <small>0{projects.indexOf(p)+1}</small><span>{p.name}</span><b>↗</b>
          </button>
          </div>)}
        </div>
      </div>
    </FadeInSection>

    {selected && (
      <dialog ref={dialog} className="case-dialog" aria-label={selected.name}
        onClose={()=>setSelected(null)} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
          <div className="cs-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cs-modal-body">
              <div className="cs-modal-top">
                <div>
                  <div className="cs-category">{selected.category}</div>
                  <h3 className="cs-modal-title">{selected.name}</h3>
                </div>
                <button
                  type="button"
                  className="cs-modal-close"
                  onClick={() => dialog.current.close()}
                  aria-label="Close case study"
                >
                  Close
                </button>
              </div>

              <p className="cs-modal-desc">{selected.description}</p>

              {selected.steps?.length > 0 && (
                <div className="cs-steps">
                  {selected.steps.map((step, i) => (
                    <div key={step} className="cs-step">
                      <span className="cs-step-num">{String(i + 1).padStart(2, "0")}</span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="cs-modal-foot">
                <span className="cs-tech">{selected.tech.join(" / ")}</span>
                <ProjectLinks project={selected} onPlay={event=>{
                  onPlay(event);
                  dialog.current.close();
                }}/>
              </div>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
