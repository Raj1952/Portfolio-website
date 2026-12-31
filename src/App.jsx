import {lazy,Suspense} from "react";
import {useSheetFallback} from "./useSheetFallback";
import PixelSeam from "./components/PixelSeam";
import Footer from "./components/Footer";
import { useState, useEffect, useRef } from "react";
import NavBar from "./components/NavBar.jsx";

import HeroCover from "./components/HeroCover.jsx";
import About from "./components/About.jsx";
import Experience from "./components/Experience.jsx";
import Projects from "./components/Projects.jsx";
import Photography from "./components/Photography.jsx";
const MusicShowcase = lazy(() => import("./components/MusicShowcase.jsx"));
import Interests from "./components/Interests.jsx";
import OrbitalArchive from "./components/OrbitalArchive.jsx";
const MediaDetail = lazy(() => import("./components/MediaDetail.jsx"));
import PhotographyCollection from "./components/PhotographyCollection.jsx";
import GameOverlay from "./game/GameOverlay.jsx";




export default function App() {
  const archiveBookmark=useRef({filter:"All",index:0,grid:false,flight:true});
  useSheetFallback();
  const [gate,setGate]=useState(null);
  const gameActive=!!gate;
  function play(e){
    const r=e.currentTarget.getBoundingClientRect();

    setGate({x:r.left+r.width/2,y:r.top+r.height/2});
  }
  const [artActive, setArtActive] = useState(window.location.hash === "#art");
  const [orbitActive, setOrbitActive] = useState(window.location.hash === "#orbit");
  const [musicOpen, setMusicOpen] = useState(window.location.hash === "#music");
  const [logActive, setLogActive] = useState(window.location.hash.startsWith("#log/"));


  useEffect(() => {
    const onHash = () => {
      setMusicOpen(window.location.hash === "#music");
      setArtActive(window.location.hash === "#art");
      setOrbitActive(window.location.hash === "#orbit");
      setLogActive(window.location.hash.startsWith("#log/"));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const closeArt = () => {
    window.location.hash = "#photography";
  };

  const openOrbit = () => {
    archiveBookmark.current={filter:"All",index:0,ring:false,grid:false,flight:true};
    setMusicOpen(false);
    window.location.hash = "#orbit";
  };

  const closeOrbit = () => {
    window.location.hash = "#beyond-work";
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <NavBar play={play} hidden={artActive || orbitActive || musicOpen || logActive} />

      <main id="main" className="content">
        <HeroCover />
        <PixelSeam index={0} />
        <About />
        <PixelSeam index={1} />
        <Experience />
        <PixelSeam index={2} />
        <Projects onPlay={play} />
        <PixelSeam index={3} />
        <Photography />
        <PixelSeam index={4} />
        <Interests
          onOpenOrbit={openOrbit}
          onOpenMusic={() => {window.location.hash="#music"}}
        />
        <PixelSeam index={5} />
        <Footer />
      </main>
      <Suspense fallback={null}>
      {logActive && <MediaDetail />}
      <PhotographyCollection active={artActive} onClose={closeArt} />
      {musicOpen && <MusicShowcase onClose={closeOrbit} />}
      {orbitActive && <OrbitalArchive bookmark={archiveBookmark} onClose={closeOrbit} />}

      </Suspense>
      {gameActive && <GameOverlay origin={gate} onQuit={() => setGate(null)} />}
    </>
  );
}
