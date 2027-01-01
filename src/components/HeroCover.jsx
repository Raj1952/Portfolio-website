import {useEffect,useRef} from "react"
import "@fontsource/just-me-again-down-here/latin-400.css"
import "./Meadow.css"
export default function HeroCover({suspended}){
 const frame=useRef(null)
 useEffect(()=>{
  const element=frame.current
  let visible=false
  const sync=()=>element.contentWindow?.postMessage({
    asciilive:"pause",paused:suspended || !visible || document.hidden
  },location.origin)
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    sync()
  })
  observer.observe(element)
  element.addEventListener("load",sync)
  document.addEventListener("visibilitychange",sync)
  return ()=>{
    observer.disconnect()
    element.removeEventListener("load",sync)
    document.removeEventListener("visibilitychange",sync)
  }
 },[suspended])
 return <section id="top" className="meadow">
 <iframe title="Pusteblume" ref={frame} src="/meadow/"/>
 <div><h1>Rajvardhan<br/>Jagtap</h1><p>Software engineer<br/><i>& photographer</i></p><small>I build machine learning systems and sometimes get carried away making games.</small></div>
    <aside><a href="#projects" data-cursor="Explore">Selected work <span aria-hidden="true">↓</span></a><a target="_blank" href="/meadow/credits.html" aria-label="Animation credits (opens in a new tab)" rel="noopener"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 5.5v1.6"/></svg><span>Animation credits</span></a></aside>
 </section>
}