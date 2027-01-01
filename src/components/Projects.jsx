import {lazy,Suspense,useState,useSyncExternalStore} from "react"
import FadeInSection from "./FadeInSection"
import homeShot from "./site-top.jpg"
import beyondShot from "./site-beyond-work.jpg"
import parent from "./care0.webp"
import family from "./care1.webp"
import metrics from "../data/locality.json"
import "./CoreWork.css"

const Study=lazy(()=>import("./Study"))
const git="https://github.com/Raj1952/"
const work=[
  ["CareCircle","Prototype","A daily check-in for parents and their families. GitHub prototype · not store-released",[
    ["iOS GitHub",git+"CareCircle-iOS"],["Android GitHub",git+"CareCircle-Android"]]],
  ["Locality","Streamlit","How many cafés would you expect in a Mumbai neighbourhood?",[
    ["GitHub",git+"Locality"],["Streamlit (may sleep)","https://locality-intelligence-mumbai.streamlit.app/"]]],
  ["Tempo","Streamlit","My 2026 World Cup model estimates the odds of a win, a loss or a draw.",[
    ["GitHub",git+"WorldCup26"],["Streamlit (may sleep)","https://tempo-worldcup26.streamlit.app/"]]],
  ["Slipvault","Shipped","Dash from wall to wall through 24 chambers in zero gravity.",[
    ["GitHub",git+"slipvault"],["Live","/slipvault"]]],
  ["Portfolio Website","Shipped","I hid a game in the yellow flower. Click it to play.",[
    ["GitHub",git+"Portfolio-website"],["Live","https://rajvardhanjagtap.com/"]]]
]
const stories = {
  CareCircle: [
    "When should a missed check-in worry someone?",
    "A parent who’s late checking in might just be out for a walk. I built in a 90-minute grace period before alerting the family.",
    "I split the app into two views. Parents get a simple check-in. Family members can see the status without asking for another update. I built the prototype in SwiftUI and Kotlin, with Firebase handling the shared data."
  ],
  Locality: [
    "Would the estimates hold up across town?",
    "I used OpenStreetMap data from 137 Mumbai neighbourhoods. Nearby streets can look a lot alike, so I held out whole geographic groups when testing the models.",
    "For nine of ten business types, the model beat a simple average. Gyms were the exception. The model missed by 18.82 gyms on average, compared with 17.47 for the baseline. I’d use the simpler estimate there."
  ],
  Slipvault: [
    "What counts as a floor in zero gravity?",
    "In Slipvault, the wall you reach becomes your footing. That turns a dash into two decisions. Where will I land, and where can I go from there?",
    "I run the simulation at 120 steps per second, separately from drawing the frames. That keeps the timing of a dash consistent across displays. Try landing on the ceiling in the first chamber."
  ]
}

function Links({items}){
  return <div className="work-links">{items.map(([label,url])=>
    <a key={url} href={url} target="_blank" rel="noopener noreferrer"
      data-cursor={label.includes("GitHub")?"Open code":label.includes("sleep")?"May sleep":"View website"}>
      {label} ↗
    </a>)}</div>
}
const sample = [...metrics.slice(0,5), metrics.find(m=>m.key==="gym")]
const scale = Math.ceil(Math.max(...sample.flatMap(m=>[m.cvMae,m.baselineMae]))/5)*5
function SitePreview(){
 const [beyond,setBeyond]=useState(false)
 return <div className="site-preview">
   <img src={beyond?beyondShot:homeShot} alt={beyond?"Story Archive and Music on the portfolio":"Portfolio homepage with ASCII dandelions"}/>
   <button type="button" onClick={()=>setBeyond(!beyond)}>{beyond?"← Show homepage":"Show Beyond Work →"}</button>
 </div>
}

function MatchPreview(){
 return <div className="forecast">
   <header>Tempo <small>World Cup / 2026</small></header>
   <svg viewBox="0 0 320 88" aria-hidden="true" fill="none" stroke="currentColor">
    <path d="M1 1H319V87H1Z M160 1V87 M1 18H45V70H1 M319 18H275V70H319 M1 32H16V56H1 M319 32H304V56H319"/>
    <circle cx="160" cy="44" r="27"/><circle cx="160" cy="44" r="3" fill="currentColor"/>
   </svg>
   <div className="result-strip">{[54,26,20].map((v,i)=><span key={v} style={{flex:v}}>{v}%<small>{["Home","Draw","Away"][i]}</small></span>)}</div>
   <footer>Illustrative match probabilities</footer>
 </div>
}

function Plate({index}){
  if(index===0)return <div className="phones"><img src={parent} alt="CareCircle parent check-in"/><img src={family} alt="CareCircle family dashboard"/></div>
  if(index===1)return <div className="metrics"><strong>Mumbai</strong><p>Mean absolute error · lower is better</p>
    <p className="chart-key">━ Model &nbsp; │ Baseline</p>
    {sample.map(m=><div key={m.key} className={m.cvMae>m.baselineMae?"weak":""}>
      {m.label}{m.cvMae>m.baselineMae?" · weak signal":""}<b>{m.cvMae.toFixed(2)} vs {m.baselineMae.toFixed(2)}</b>
      <span className="error-track" aria-hidden="true" style={{"--baseline":m.baselineMae/scale*100+"%"}}>
        <span style={{width:m.cvMae/scale*100+"%"}}/>
      </span>
    </div>)}</div>
  if(index===2)return <MatchPreview/>
  if(index===3)return <Suspense fallback="Slipvault"><Study index={6}/></Suspense>
  return <SitePreview/>
}
const compact=matchMedia("(max-width:800px)")
function subscribe(listener){
 compact.addEventListener("change",listener)
 return ()=>compact.removeEventListener("change",listener)
}
export default function Projects({onPlay}){
 const mobile=useSyncExternalStore(subscribe,()=>compact.matches)
 const [active,setActive]=useState(0)
 return <section id="projects" className="core-work">
  <FadeInSection>
   <div className="work-head"><h2 className="section-title" data-platform>Selected work</h2></div>
   <div className="core-index">
    <figure className={'core-plate plate-'+active} id="work-preview">
     {!mobile&&<Plate index={active}/>}<figcaption>0{active+1} / {work[active][0]}</figcaption>
    </figure>
    <div>{work.map(([name,status,note,links],i)=>
     <article key={name} onPointerEnter={e=>{if(!mobile && e.pointerType==='mouse')setActive(i)}} onFocus={e=>{if(!mobile)setActive(i)}} className={active===i?"chosen":""}>
      <button type="button" className="choose-work" aria-controls={mobile?undefined:"work-preview"} aria-pressed={active===i}
       onClick={e=>{setActive(i); if(mobile){const button=e.currentTarget;requestAnimationFrame(()=>button.scrollIntoView({block:"start",behavior:"instant"}))}}}>
        <strong>{name}</strong> <span>/ {status} 2026</span>
        {mobile&&<small>{active===i?"Preview open":"View preview ↓"}</small>}
      </button>
      <p>{note}</p>
      {mobile&&active===i&&<div className={'inline-plate plate-'+i}><Plate index={i}/></div>}
      <div className="work-actions"><Links items={links}/>{i===3&&<button onClick={onPlay} data-cursor="Play">Play here ↓</button>}</div>
      {stories[name] && <details className="work-story">
        <summary data-cursor="Read">{stories[name][0]}</summary>
        {stories[name].slice(1).map(text=><p key={text}>{text}</p>)}
      </details>}
     </article>)}
     <div className="also"><small>Also built</small><strong>FastAPI × Ollama</strong>
      <Links items={[["GitHub",git+"rag-fastapi-ollama"],["Write-up","https://learn.nextwork.org/thoughtful_turquoise_shy_bee/docs/ai-devops-api"]]}/></div>
    </div>
   </div>
  </FadeInSection>
 </section>
}
