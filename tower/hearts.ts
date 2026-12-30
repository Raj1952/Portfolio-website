import './hearts.css';

// Enamel facets, brass rim and Vesp's twin lights. No shared SVG paint IDs.
export const heartIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
  <path d="M20 37 5 22C-4 11 10 -3 20 8 30 -3 44 11 35 22Z" fill="#271629" stroke="#170e20" stroke-width="4" stroke-linejoin="round"/>
  <path class="heart-rim" d="M20 36 5 21C-3 11 10 -2 20 9 30 -2 43 11 35 21Z" fill="#5c2438" stroke="#ffdc95" stroke-width="2" stroke-linejoin="round"/>
  <g class="heart-glass">
    <path fill="#f24c52" d="M20 32 7 19C1 10 12 2 20 13 28 2 39 10 33 19Z"/>
    <path fill="#ff9071" d="M7 19C1 10 12 2 20 13L12 17ZM20 13Q29 1 34 12L28 17Z"/>
    <path fill="#ad2245" d="M20 32 7 19 16 21 20 26 24 21 33 19Z"/>
    <path fill="#ffbea2" d="M20 32 16 23 20 25 24 23Z"/>
    <path fill="#241529" d="M11 13 20 16 29 13 27 21 20 25 13 21Z"/>
    <path fill="#ffe282" d="M15 17h3v4h-3zM22 17h3v4h-3z"/>
    <path d="M8 13Q9 10 12 10M28 10h1" stroke="#fff4d6" stroke-linecap="round" stroke-width="2.5"/>
  </g>
</svg>`;

let button: HTMLButtonElement | undefined;
let last = -1;
let lastCharge = -1;

function mount(){
  const el = document.createElement('button');
  el.type='button';
  el.className='vesp-life';
  el.setAttribute('aria-describedby','vesp-life-help');
  el.setAttribute('aria-expanded','false');
  el.innerHTML=`<span class="life-row">${heartIcon.repeat(5)}</span>
    <span class="life-thread" aria-hidden="true">${'<i></i>'.repeat(5)}</span>
    <span class="life-note" role="tooltip" id="vesp-life-help">
      <strong></strong>
      Five coins mend one heart. Stop by a lit waystone and press E or Space to heal fully.
      <br>Lose the last heart and your cores and shards return to their rooms. You keep your coins.
    </span>`;
  const setOpen=(open:boolean)=>{
    el.classList.toggle('is-open',open);
    el.setAttribute('aria-expanded', String(open));
  };
  el.addEventListener('click',()=>setOpen(!el.classList.contains('is-open')));
  el.addEventListener('blur',()=>setOpen(false));
  el.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();setOpen(false);el.blur()}
    if(e.key===' '||e.key==='Enter')e.stopPropagation();
  });
  document.addEventListener('pointerdown',e=>{
    if(!el.contains(e.target as Node))setOpen(false);
  });
  document.querySelector('#hud .hud-bottom-right')!.prepend(el);
  return el;
}

export function renderHearts(health:number,charge:number){
  if(health===last&&charge===lastCharge)return;
  const el=button??=mount();
  const label = `${health} of 5 hearts · ${charge}/5 coins`;
  el.setAttribute('aria-label',label);
  el.querySelector('strong')!.textContent=label;
  el.querySelectorAll('svg').forEach((heart,i)=>{
    const full=i<health;
    heart.classList.toggle('is-empty',!full);
    if(last>=0 && full!==(i<last) && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      heart.animate(full
        ? [{transform:'scale(.7)'},{transform:'scale(1.24)',filter:'brightness(1.8)'},{transform:'scale(1)'}]
        : [{transform:'translateY(-12%)'},{transform:'scale(.72)'},{transform:'scale(1)'}],
        {duration:360,delay:full?i*45:0,easing:'ease-out'});
    }
  });
  el.querySelectorAll('i').forEach((point,i)=>point.classList.toggle('lit',i<charge));
  el.classList.toggle('is-critical',health===1);
  last=health;
  lastCharge=charge;
}
