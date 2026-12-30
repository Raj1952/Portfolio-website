import SlipvaultGate from "./SlipvaultGate";
import { useEffect, useState } from "react";

import { links } from "../data/content";

const chapters = [["about","About"],["experience","Experience"],["projects","Projects"],["photography","Photography"],["beyond-work","Beyond"]];

export default function NavBar({ hidden,play }) {
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState("");
  useEffect(() => {
    function update() {
      const visible = chapters.filter(([id]) => document.getElementById(id)?.getBoundingClientRect().top < innerHeight * .42);
      setActive(visible.at(-1)?.[0] || "");
      document.body.classList.toggle("past-cover",scrollY > innerHeight * .65);
      document.body.classList.toggle("scrolled",scrollY > 50);
    }
    function escape(e) { if(e.key === "Escape") setOpen(false); }
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("keydown",escape);
    return () => {
      window.removeEventListener("scroll",update);
      window.removeEventListener("keydown",escape);
    };
  },[]);
  if(hidden) return null;
  return <header className={"mast"+(open?" expanded":"")}>
    <div className="flower-pair">
    <a className="signature" href="#top" aria-label="Rajvardhan Jagtap home" onClick={()=>setOpen(false)}>
      <img src="/rj.svg" alt="" width="48" height="48"/>
    </a>
    <SlipvaultGate onClick={e=>{setOpen(false);play(e)}}/>
    </div>
    <button className="menu-trigger" aria-expanded={open} aria-controls="chapters" onClick={()=>setOpen(!open)}>{open?"Close ×":"Menu ☰"}</button>
    <nav id="chapters" aria-label="Portfolio">
      {chapters.map(([id,title])=><a key={id} href={"#"+id} data-label={title} aria-current={active===id?"location":undefined} onClick={()=>setOpen(false)}><span>{title}</span></a>)}
    </nav>
    <a className="reach" href={"mailto:"+links.email}>Let’s talk <span>↗</span></a>
  </header>;
}
