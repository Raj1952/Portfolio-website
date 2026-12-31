import fast from '../data/fast.json';

const pending=new Map();
const recent=new Map();
export function warm(url,priority="low"){
  if(!url || navigator.connection?.saveData || pending.has(url) || recent.has(url))return;
  const img=new Image();
  img.fetchPriority=priority;
  pending.set(url,img);
  img.src=url;
  img.decode().then(()=>{
    recent.set(url,img);
    if(recent.size>(innerWidth<680 ? 8 : 24))recent.delete(recent.keys().next().value);
  }).catch(()=>{}).finally(()=>pending.delete(url));
}
export async function warmEssay(slug){
  if(navigator.connection?.saveData)return;
  const {essays}=await import('../data/essays');
  essays[slug]?.images.forEach(src=>warm(fast.previews[src]||src));
}

// Retry the actual selected resolution once, even for responsive images.
export function retryImage(event){
  const image=event.currentTarget;
  const source=image.currentSrc || image.src;
  if(!source)return;
  const url=new URL(source,location.href);
  if(url.origin!==location.origin)return;
  if(url.searchParams.has("retry")){
    const fallback=image.dataset.original;
    if(fallback && new URL(fallback,location.href).pathname!==url.pathname)image.src=fallback;
    return;
  }
  url.searchParams.set("retry","1");
  image.removeAttribute("srcset");
  image.src=url.href;
}
