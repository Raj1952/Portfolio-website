import {warmPosters} from "./components/ArchivePoster";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/dm-sans";
import "./cinema.css";
import "./garden.css";
import "./chapters.css";

// Direct essay visits share the same reader as legacy archive bookmarks.
const story = location.pathname.match(/^\/stories\/([a-z0-9-]+)$/);
if (story) {
  if (!location.hash) history.replaceState(null,"",location.pathname+location.search+"#log/"+story[1]);
  window.addEventListener("hashchange",()=>{
    if (location.pathname.startsWith("/stories/")) location.replace("/"+location.hash);
  },{once:true});
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import "./beyond.css";
import "./archive.css";

import "./chapter-motion.css";
import "./section-reveals.css";
import "./viewport.css";
import "./bio-fit.css";
import "./work-fit.css";

// Warm the game bundle after the first paint without running the game.
if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType || "")) {
  if (!location.hash || ["#top","#beyond-work","#orbit"].includes(location.hash)) warmPosters();
  window.addEventListener("load", () => {
    const warm = async () => {
      try {
        const response = await fetch("/slipvault.html", {priority:"low"});
        const html = await response.text();
        for (const [,path] of html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:js|css))"/g)) {
          const hint = document.createElement("link");
          hint.rel = "prefetch";
          hint.href = path;
          document.head.append(hint);
        }
      } catch { /* Opening the game will retry normally. */ }
    };
    if (window.requestIdleCallback) window.requestIdleCallback(warm);
    else setTimeout(warm, 1500);
  }, {once:true});
}

const home = [document.title, document.querySelector('meta[name="description"]').content];
const views = new Map([
  ['#art', ['Photography', 'Browse photographs by Rajvardhan Jagtap, from city streets to the night sky.']],
  ['#music', ['Music', 'Explore the records and artists I keep coming back to.']],
  ['#orbit', ['Story Archive', 'Personal essays on the stories that stayed with me.']],
]);
function updateMetadata() {
  const hash = location.hash;
  const [title, description] = views.get(hash) || home;
  document.title = title === home[0] ? title : title + ' | Rajvardhan Jagtap';
  const meta = document.querySelector('meta[name="description"]');
  meta.content = description;
  if (hash.startsWith('#log/')) import('./data/orbitalMedia').then(({orbitalAll}) => {
    if (location.hash !== hash) return;
    const entry = orbitalAll.find(item => item.slug === hash.slice(5));
    if (!entry) return location.replace('#orbit');
    document.title = entry.title + ' | Rajvardhan Jagtap';
    meta.content = entry.title + ' — ' + entry.description;
  });
}
window.addEventListener('hashchange', updateMetadata);
updateMetadata();
