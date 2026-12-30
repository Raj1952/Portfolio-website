import posters from "../data/posters.json";
import {warm} from "./warmMedia";
import {orbitalHighlights,orbitalAll} from "../data/orbitalMedia";

const first = new Set(orbitalHighlights.map(item=>item.id));
export const archiveOrder = [...orbitalHighlights,...orbitalAll.filter(item=>!first.has(item.id))];


// Warm the same URLs used by the flight, reel and grid, starting at the centre.
export function warmPosters(){
  if(navigator.connection?.saveData)return;
  const items=archiveOrder;
  const offsets=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,-9];
  for(const offset of offsets){
    const {cover}=items[(offset+items.length)%items.length];
    const url=posters[cover]||cover;
    warm(url);
  }
}

export default function ArchivePoster({item,priority="auto",loading="eager"}){
  const src=item.cover;
  return <img alt="" draggable="false" decoding="async" loading={loading}
    fetchPriority={priority} src={posters[src]||src}
    onLoad={e=>e.currentTarget.classList.add("ready")}
    onError={e=>{if(e.currentTarget.getAttribute("src")!==src)e.currentTarget.src=src}}/>;
}
