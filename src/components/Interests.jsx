import {useEffect} from "react";
import fast from "../data/fast.json";
import FadeInSection from "./FadeInSection.jsx";


import {warm} from "./warmMedia";
import { spotifyPlaylists,spotifyProfile } from "../data/spotify.js";

export default function Interests({ onOpenOrbit, onOpenMusic }) {
  useEffect(()=>{
    if(navigator.connection?.saveData)return;
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();
      warm(spotifyPlaylists[0].cover);
      warm(spotifyPlaylists[0].tracks[0]?.art);
      import("./ArchivePoster").then(m=>m.warmPosters()).catch(()=>{});
      import("./OrbitalArchive").catch(()=>{});
      import("./MusicShowcase").catch(()=>{});
      import("./MediaDetail").catch(()=>{});
    },{rootMargin:"2400px"});
    observer.observe(document.getElementById("beyond-work"));
    return ()=>observer.disconnect();
  },[]);
  return (
    <section id="beyond-work">
      <FadeInSection>
        <div className="bw-head">
          <div>
            <h2 className="section-title" data-platform>Beyond work</h2>
          </div>
        </div>
          <div className="bw-portal-grid">
            <button type="button" className="bw-portal-card bw-portal-card--orbit" onClick={onOpenOrbit}>
              <div className="bw-portal-preview" aria-hidden="true">
                <img loading="lazy" src={fast.previews["/media/covers/game-clair-obscur-expedition-33.jpg"]||"/media/covers/game-clair-obscur-expedition-33.jpg"} alt="" className="bw-fan-1" />
                <img loading="lazy" src={fast.previews["/media/covers/anime-frieren-beyond-journey-s-end.jpg"]||"/media/covers/anime-frieren-beyond-journey-s-end.jpg"} alt="" className="bw-fan-2" />
                <img loading="lazy" src={fast.previews["/media/covers/manga-chainsaw-man.jpg"]||"/media/covers/manga-chainsaw-man.jpg"} alt="" className="bw-fan-3" />
              </div>
              <div className="bw-portal-body">
                <span className="bw-portal-kicker">
                  Still thinking about these
                </span>
                <h3>Story archive</h3>
                <p>I wrote about the scenes I keep coming back to in games, anime and manga.</p>
                <span className="bw-portal-cta">Open archive ↗</span>
              </div>
            </button>

            <button type="button" className="bw-portal-card bw-portal-card--music" onClick={onOpenMusic}>
              <div className="bw-portal-preview" aria-hidden="true">
                <div className="bw-vinyl-peek">
                  <img loading="lazy" src={spotifyProfile.avatar} alt="" />
                </div>
              </div>
              <div className="bw-portal-body">
                <span className="bw-portal-kicker">Spotify, {spotifyProfile.name}</span>
                <h3>Music</h3>
                <p>My Spotify playlists, top artists, and playable 30-second previews.</p>
                <span className="bw-portal-cta">Enter listening room ↗</span>
              </div>
            </button>
          </div>
      </FadeInSection>
    </section>
  );
}
