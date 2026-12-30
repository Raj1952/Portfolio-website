import { useState } from "react";
import Bloom from "./Bloom";

export default function HeroCover(){
  const [edition,setEdition]=useState(0);
  const change=()=>setEdition(i=>(i+1)%3);
  return <section id="top" className={"poster edition-"+edition}>
    <div className="print">
      <h1 aria-label="Rajvardhan Jagtap">
        <span>Rajvardhan</span> <span>Jagtap</span>
      </h1>
      <button className="specimen" onClick={change} aria-label="Change flower color">
        <svg viewBox="0 0 100 100" className="fallback" aria-hidden="true">
          {Array.from({length:9},(_,i)=><ellipse key={i} cx="50" cy="27" rx="10" ry="21" transform={"rotate("+i*40+" 50 47)"}/>)}
          <circle cx="50" cy="47" r="11" fill="#ffbd00"/>
        </svg>
        <Bloom variant={edition}/>
      </button>
    </div>
    <div className="caption">
      <p>Software engineer<br/> & photographer</p>
      <a href="#projects"><span>Selected work</span> <b>↓</b></a>
      <button onClick={change} className="swatches" aria-label="Next flower color">
        <span>{["Poppy","Iris","Peony"].map((name,i)=><i key={name} className={edition===i?"chosen":""}/>)}</span>
        <span aria-live="polite">Bloom {edition+1} / 3</span> ↻
      </button>
    </div>
  </section>;
}
