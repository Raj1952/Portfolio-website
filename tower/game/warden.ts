import type { RoomDef, SaveData } from './types';

type Core = SaveData['cores'][number];
const seals = {
  tide: {name:'The Drowned Bell', x:529, y:142, beat:3.55, radius:21},
  lunar: {name:'The Index', x:529, y:198, beat:3.25, radius:18},
  zenith: {name:'The Split Hour', x:577, y:123, beat:3.05, radius:16}
};

// Time runs on the physics clock. The warning locks to a position, never tracks
// through the strike. The stolen core is banked only by crossing a real exit.
export class Warden {
  age = 0;
  attack = -1;
  cycle = 0;
  targetX = 0;
  targetY = 0;
  escaping = false;
  constructor(readonly id: Core) {}
  static enter(room: RoomDef, save: SaveData) {
    const id = room.entities.find(e=>e.kind==='core')?.coreId;
    return id && !save.cores.includes(id) ? new Warden(id) : null;
  }
  get seal(){ return seals[this.id]; }
  get front(){ return this.seal.x + 45 - Math.max(0,this.age-2.8)*(this.id==='zenith'?58:46); }
  get horizontal(){return this.id==='tide'||(this.id==='zenith' && this.cycle%2===0);}
  get firing(){return this.attack>=1.34 && this.attack<1.50;}
  take(){this.escaping=true;this.age=0;this.attack=-1;}
  step(dt:number,x:number,y:number,sound:()=>void){
    this.age+=dt;
    if(this.escaping) return x>this.front+3;
    if(this.age<2.0) return false;
    if(this.attack<0 || this.attack>=this.seal.beat){
      this.attack=0;
      this.targetX=x;
      this.targetY=y;
      this.cycle++;
    }
    const before=this.firing;
    this.attack+=dt;
    if(!before && this.firing) sound();
    if(!this.firing) return false;
    const distance=this.horizontal?Math.abs(y-this.targetY):Math.abs(x-this.targetX);
    return distance<this.seal.radius;
  }
  draw(c:CanvasRenderingContext2D,still:boolean){
    const {x,y,radius}=this.seal;
    const t=still?0:this.age;
    c.save();
    if(this.escaping){
      const edge=this.front;
      const ink=c.createLinearGradient(edge,0,edge+120,0);
      ink.addColorStop(0,'#ff704e');ink.addColorStop(.12,'#612842dc');ink.addColorStop(1,'#211831e6');
      c.fillStyle=ink;c.fillRect(edge,0,768-edge,448);
      c.strokeStyle='#fff1ae';c.lineWidth=2;c.beginPath();
      for(let i=0;i<=448;i+=4)c.lineTo(edge+Math.sin(i*.065+t*7)*3,i);
      c.stroke();
      for(let i=0;i<17;i++){
        const a=edge+12+(i*79-t*70%52+52)%180,b=(i*79)%448;
        c.fillStyle='#efb579';c.fillRect(a,b,2+i%6,1);
      }
      c.restore();return;
    }
    if(this.attack>=0 && this.attack<1.50){
      c.save();
      if(this.horizontal)c.translate(0,this.targetY);
      else {c.translate(this.targetX,0);c.rotate(Math.PI/2);}
      c.fillStyle=this.firing?'#f03e27e8':'#ed422c30';
      c.fillRect(0,-radius,768,radius*2);
      c.strokeStyle=this.firing?'#fff5ab':'#9c2232';c.lineWidth=this.firing?5:1.6;
      if(!this.firing){
        c.setLineDash([7,5]);
        c.strokeRect(0,-radius,768,radius*2);
        c.setLineDash([]);
        // Arrows point across the strike, showing the safe direction to dash.
        const extent=this.horizontal?768:448;
        const lift=still?6:3+7*this.attack/1.34;
        for(let at=96;at<extent;at+=128)for(const sign of [-1,1]){
          const edge=sign*(radius+lift);
          c.beginPath();c.moveTo(at-5,edge);c.lineTo(at,edge+sign*5);c.lineTo(at+5,edge);
          c.lineWidth=4;c.strokeStyle='#4b1626';c.stroke();
          c.lineWidth=2;c.strokeStyle='#ffe39a';c.stroke();
        }
        c.strokeStyle='#9c2232';c.lineWidth=1.6;
      }
      const r=this.firing?0:radius*(1-this.attack/1.34);
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(0,side*r);c.lineTo(768,side*r);c.stroke();
      }
      c.restore();
    }
    c.translate(x,y+Math.sin(t*2)*5);
    c.strokeStyle='#37213c';c.fillStyle='#35243e';c.lineWidth=2;
    // The three relics share an iris but each carries its own instrument.
    c.save();
    c.lineWidth=1.5;
    c.strokeStyle='#f9d791';
    if(this.id==='tide'){
      for(let k=-2;k<=2;k++){
        c.beginPath();c.moveTo(k*9,14);
        const end=Math.cos(t*2+k)*5+k*11, height=74-Math.abs(k)*9;
        c.quadraticCurveTo(k*11+Math.sin(t*2)*6,42,end,height);
        c.stroke();c.fillStyle='#feda92';c.fillRect(end-2,height,4,6);
      }
    } else if(this.id==='lunar'){
      for(const sign of [-1,1]){
        c.save(); c.rotate(sign*.57+t*.14);
        c.beginPath();c.ellipse(0,0,28,58,0,0,Math.PI*2);c.stroke();
        c.fillStyle='#fff6dd';c.beginPath();c.arc(0,58*sign,4,0,Math.PI*2);c.fill();
        c.restore();
      }
    } else {
      c.rotate(.42*Math.sin(t*2.7));
      c.beginPath();c.moveTo(0,-104);c.lineTo(0,65);c.stroke();
      c.beginPath();c.moveTo(-7,56);c.lineTo(0,80);c.lineTo(7,56);c.closePath();c.fill();c.stroke();
    }
    c.restore();
    const n=this.id==='zenith'?8:this.id==='lunar'?6:4;
    for(let i=0;i<n;i++){
      c.save();c.rotate(i*2*Math.PI/n+t*.32);
      const reach=42+Math.cos(t*3+i)*4+(this.firing?9:0);
      c.beginPath();c.moveTo(-9,13);c.quadraticCurveTo(-14,27,0,reach);
      c.lineTo(7,22);c.closePath();c.fill();c.stroke();
      c.strokeStyle='#f9c578';c.beginPath();c.moveTo(-5,19);c.lineTo(0,reach-6);c.stroke();c.restore();
    }
    c.beginPath();c.arc(0,0,22,0,Math.PI*2);c.fill();c.strokeStyle='#fcd591';c.stroke();
    c.fillStyle='#fff3cb';c.beginPath();c.ellipse(0,0,17,this.firing?3:10,0,0,Math.PI*2);c.fill();
    c.fillStyle='#bb3420';c.beginPath();c.arc(Math.sign(this.targetX-x)*5,Math.sign(this.targetY-y)*3,6,0,Math.PI*2);c.fill();
    c.restore();
  }
}
