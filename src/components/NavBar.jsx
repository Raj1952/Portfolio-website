import "./NavBar.css";
import SlipvaultGate from "./SlipvaultGate";
import { useEffect, useState } from "react";

import { links } from "../data/content";

const chapters = [["projects","Projects"],["about","About"],["experience","Experience"],["photography","Photography"],["beyond-work","Beyond"]];

export default function NavBar({ hidden,play }) {
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState("");
  useEffect(() => {
    const sections = chapters.map(([id]) => document.getElementById(id)).filter(Boolean);
    const footer = document.querySelector(".endpaper");
    let current, pastCover, scrolled;
    function update() {
      const threshold = Math.min(140, innerHeight * .18);
      const next = footer?.getBoundingClientRect().top < threshold ? "contact" : sections.findLast(section => section.getBoundingClientRect().top < threshold)?.id || "";
      if (next !== current) setActive(current = next);
      if (pastCover !== (scrollY > innerHeight * .65)) {
        pastCover = scrollY > innerHeight * .65;
        document.body.classList.toggle("past-cover",pastCover);
      }
      if (scrolled !== (scrollY > 50)) {
        scrolled = scrollY > 50;
        document.body.classList.toggle("scrolled",scrolled);
      }
    }
    function escape(e) { if(e.key === "Escape") setOpen(false); }
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    window.addEventListener("keydown",escape);
    return () => {
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      window.removeEventListener("keydown",escape);
    };
  },[]);
  if(hidden) return null;
  const tone = !active ? "night" : active === "contact" ? "outro" :
    ["photography","beyond-work"].includes(active) ? "charcoal" : "paper";
  return <header data-tone={tone} className={"mast"+(open?" expanded":"")}>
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
