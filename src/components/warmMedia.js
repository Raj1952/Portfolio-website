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
    if(recent.size>24)recent.delete(recent.keys().next().value);
  }).catch(()=>{}).finally(()=>pending.delete(url));
}
export async function warmEssay(slug){
  if(navigator.connection?.saveData)return;
  const {essays}=await import('../data/essays');
  essays[slug]?.images.forEach(src=>warm(fast.previews[src]||src));
}
