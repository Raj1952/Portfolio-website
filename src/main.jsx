import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/dm-sans";
import "./cinema.css";
import "./garden.css";
import "./chapters.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import "./beyond.css";
import "./archive.css";

import "./chapter-motion.css";
import "./section-reveals.css";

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
