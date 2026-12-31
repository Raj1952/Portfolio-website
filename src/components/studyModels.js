import { eases } from "animejs";
import * as T from "three";

const ink=0x211934, lemon=0xffdc57, mint=0x65efcc, paper=0xfffbf1, coral=0xff624e;
const tau=Math.PI*2;

// Local coordinates keep the animated parts attached while the viewer turns.
export function buildStudy(id) {
  const root=new T.Group();
  const animators=[];
  const wire=new T.LineBasicMaterial({color:ink,transparent:true,opacity:.64});
  const normal=new T.MeshNormalMaterial({polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const paints=new Map();
  function mesh(parent,geo,x,y,z,color,grid=false){
    if(color!==undefined&&!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({color,roughness:.46}));
    const m=new T.Mesh(geo,paints.get(color)||normal);
    m.position.set(x,y,z);
    const lines=new T.LineSegments(grid?new T.WireframeGeometry(geo):new T.EdgesGeometry(geo,25),wire);
    if(lines.geometry.attributes.position.count)m.add(lines);
    else lines.geometry.dispose();
    parent.add(m);
    return m;
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const box=(p,x,y,z,w,h,d,c)=>mesh(p,new T.BoxGeometry(w,h,d),x,y,z,c);
  const ball=(p,x,y,z,r,c)=>mesh(p,new T.SphereGeometry(r,16,10),x,y,z,c,c===undefined);
  const disc=(p,x,y,z,r,h,c)=>mesh(p,new T.CylinderGeometry(r,r,h,24),x,y,z,c);
  function link(p,a,b,r=.017,c=ink){
    const from=new T.Vector3(...a),to=new T.Vector3(...b);
    const mid=from.clone().lerp(to,.5);
    const m=disc(p,mid.x,mid.y,mid.z,r,from.distanceTo(to),c);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize());
    return m;
  }
  if(id==="hybrid-ai"){
    // Reviews arrive above a retail parcel, then feature scores rise.
    const parcel=group(root,-.37,-.22,0);
    parcel.rotation.y=-.38;
    mesh(parcel,new T.BoxGeometry(1.48,1.32,1.3,5,4,4),0,0,0,undefined,true);
    box(parcel,0,.01,0,.3,1.34,1.32,lemon);
    box(parcel,-.38,-.24,.67,.52,.35,.04,paper);
    for(let i=0;i<6;i++)box(parcel,-.56+i*.066,-.24,.698,i%2?.035:.016,.21,.01,ink);
    const rating=group(root,-.19,.96,.15);
    box(rating,0,0,0,2.25,.52,.16,paper);
    const star=new T.Shape();
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5,r=k%2?.084:.178;
      star[k?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    for(let i=0;i<5;i++){
      const s=mesh(rating,new T.ExtrudeGeometry(star,{depth:.045,bevelEnabled:false}),-.84+i*.42,0,.09,i===4?ink:lemon);
      animators.push(t=>s.rotation.y=.55*Math.sin(t*3-i*.65));
    }
    animators.push(t=>rating.position.y=.96+.09*Math.sin(t*2));
    for(let i=0;i<3;i++){
      const bar=box(root,.58+i*.31,0,.28,.24,1,.32,[coral,lemon,mint][i]);
      animators.push(t=>{
        const h=.48+.38*i+.19*Math.sin(t*2-i);
        bar.scale.y=h;bar.position.y=-.95+h/2;
      });
    }
  }
  if(id==="tempo"){
    const football=group(root,0,.08,.35);
    football.add(matchBall());
    animators.push(t=>{
      football.rotation.set(.24*Math.cos(t),t*.88,.38);
      football.position.y=.095*Math.sin(t*2.1);
    });
    for(const side of [-1,1]){
      for(const y of [-1,-.36,.36,1]){
        box(root,1.35*side,y,-.2,.37,.24,.1,y>0?mint:lemon);
        link(root,[1.16*side,y,-.2],[.99*side,y,-.2]);
        link(root,[.99*side,y,-.2],[.99*side,Math.sign(y)*.68,-.2]);
      }
      for(const y of [-.68,.68]){
        link(root,[.99*side,y,-.2],[.76*side,y,-.2]);
        link(root,[.76*side,y,-.2],[.76*side,0,-.2]);
        const node=ball(root,.99*side,y,-.2,.105,coral);
        animators.push(t=>node.scale.setScalar(1+.36*Math.sin(t*4+y*3)));
      }
    }
  }
  if(id==="cattle"){
    const cow=group(root,0,-.06,0);
    const black=0x24212b,pink=0xffaaa5;
    // Paint the coat in local coordinates so the markings turn with the head.
    const skull=new T.SphereGeometry(1,112,72);
    const coords=skull.attributes.position,coat=[],color=new T.Color();
    const dark=new T.Color(black),cream=new T.Color(paper);
    for(let i=0;i<coords.count;i++){
      const x=coords.getX(i),y=coords.getY(i),z=coords.getZ(i);
      const edge=.06*Math.sin(12*y+3*x)+.04*Math.cos(14*x+8*z);
      const distance=Math.min(
        ((x+.64)/.46)**2+((y-.34)/.66)**2,
        ((x-.72)/.44)**2+((y-.08)/.5)**2,
        ((x-.36)/.32)**2+((y-.95)/.26)**2
      )-edge*3;
      color.lerpColors(dark,cream,T.MathUtils.smoothstep(distance,.85,1.15));
      coat.push(color.r,color.g,color.b);
      coords.setXYZ(i,x*.79*(1+.13*y),y*.94,z*.69);
    }
    skull.setAttribute("color",new T.Float32BufferAttribute(coat,3));
    skull.computeVertexNormals();
    cow.add(new T.Mesh(skull,new T.MeshStandardMaterial({vertexColors:true,roughness:.72})));
    for(const side of [-1,1]){
      const ear=group(cow,side*.64,.48,0);
      ball(ear,side*.29,0,0,.33,black).scale.set(1.17,.61,.42);
      ball(ear,side*.32,0,.074,.26,pink).scale.set(1.08,.47,.32);
      if(side===1){
        box(ear,.4,-.18,.13,.16,.23,.045,lemon);
        ball(ear,.4,-.115,.16,.024,ink);
      }
      const horn=mesh(cow,new T.ConeGeometry(.135,.49,16),side*.55,.88,-.06,0xffdfab);
      horn.rotation.z=-side*.52;
      const eye=group(cow,side*.385,.14,.58);
      ball(eye,0,0,0,.125,paper);
      ball(eye,0,0,.044,.113,0x181420);
      ball(eye,-.033,.043,.145,.029,paper);
      ball(cow,side*.225,-.41,1.006,.078,0x673a43).scale.set(.87,1.14,.6);
      animators.push(t=>{
        ear.rotation.z=side*(.25+.08*Math.sin(2.4*t+side)+.2*Math.pow(Math.max(0,Math.cos(3*t+side)),12));
        eye.scale.y=1-.95*Math.pow(Math.max(0,Math.cos(t*1.8-3)),110);
      });
    }
    ball(cow,0,-.48,.655,.41,pink).scale.set(1.52,.81,.92);
    animators.push(t=>{
      cow.rotation.z=.065*Math.sin(t*1.3);
      cow.rotation.x=.065*Math.cos(t*1.8);
      cow.position.y=-.06+.04*Math.sin(t*2);
    });
    for(const x of [-1,1])for(const y of [-1,1]){
      box(root,x*1.16,y*1.19,.33,.34,.05,.05,ink);
      box(root,x*1.31,y*1.04,.33,.05,.34,.05,ink);
    }
    const scan=box(root,0,0,1.14,2.48,.025,.024,mint);
    animators.push(t=>scan.position.y=1.03*Math.cos(t*1.45));
  }
  if(id==="loan"){
    disc(root,0,-1,0,.62,.18,ink);
    disc(root,0,-.86,0,.47,.12,lemon);
    disc(root,0,-.04,0,.073,1.64,ink);
    const beam=group(root,0,.74);
    box(beam,0,0,0,2.24,.085,.12,ink);
    const boss=disc(root,0,.74,.10,.15,.16,lemon);
    boss.rotation.x=Math.PI/2;
    ball(root,0,.74,.19,.067,ink);
    for(let j=-5;j<=5;j++){
      const a=j*.085;
      box(root,Math.sin(a)*.72,.74+Math.cos(a)*.72,0,.018,j%5?.065:.13,.024,j<0?0x087862:j>0?coral:ink).rotation.z=-a;
    }
    link(beam,[0,0,0],[0,.65,0],.023,ink);
    ball(beam,0,.64,0,.05,coral);
    const weight=t=>.5-.5*Math.cos(t*1.42);

    for(const side of [-1,1]){
      const pan=group(beam,side*1.03);
      for(let i=0;i<3;i++){
        const a=i*tau/3;
        link(pan,[0,0,0],[.44*Math.cos(a),-1,.44*Math.sin(a)],.012);
      }
      disc(pan,0,-1,0,.48,.08,side<0?mint:coral);
      if(side<0)for(let i=0;i<7;i++){
        const coin=disc(pan,0,-.913+i*.085,0,.234,.078,lemon);
        animators.push(t=>{
          const u=T.MathUtils.smoothstep(weight(t)*5+2-i,0,1);
          coin.visible=u>.01;
          coin.scale.setScalar(u);
          coin.position.y=-.913+i*.085+(1-u)*.38;
        });
      }
      else {
        const bill=group(pan,0,-.61,0);
        box(bill,0,0,0,.45,.65,.06,paper);
        box(bill,0,.22,.036,.35,.055,.02,coral);
        for(let row=0;row<3;row++) box(bill,-.035,.1-row*.09,.04,.26,.02,.02,ink);
        box(bill,.055,-.2,.04,.23,.06,.02,coral);
      }
      animators.push(()=>pan.rotation.z=-beam.rotation.z);
    }
    animators.unshift(t=>beam.rotation.z=-.29+.58*weight(t-.16));
  }
  if(id==="footfall"){
    const city=group(root,0,-.48);
    city.rotation.y=.56;
    box(city,0,0,0,2.35,.1,2.35,ink);
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const x=(i-2)*.45,z=(j-2)*.45;
      const peak=.35+.7*(Math.sin(i*17+j*4)+1)/2;
      const tower=box(city,x,0,z,.34,1,.34,peak>.9?coral:peak>.62?undefined:mint);
      animators.push(t=>{
        const h=.14+peak*(.62+.38*Math.sin(t*2-i*.85-j*.54));
        tower.scale.y=h;tower.position.y=.05+h/2;
      });
    }
    const pin=group(city,.45,1.38,.45);
    mesh(pin,new T.TorusGeometry(.18,.066,8,18),0,0,0,lemon);
    mesh(pin,new T.ConeGeometry(.112,.22,8),0,-.26,0,lemon).rotation.z=Math.PI;
    pin.rotation.y=-.56;
    animators.push(t=>pin.position.y=1.44+.1*Math.sin(t*2));
  }
  if(id==="ollama"){
    const chip=group(root);
    chip.rotation.z=.15;
    box(chip,0,0,0,1.24,1.24,.26,ink);
    mesh(chip,new T.BoxGeometry(.93,.93,.16,5,5,1),0,0,.18,undefined,true);
    for(let i=0;i<4;i++){
      const edge=group(chip);
      edge.rotation.z=i*tau/4;
      for(let j=-2;j<=2;j++)box(edge,.71,j*.215,0,.2,.08,.14,lemon);
    }
    for(const side of [-1,1]){
      const bubble=group(root,side*.76,side*.99,.33);
      box(bubble,0,0,0,1.19,.5,.15,side<0?paper:mint);
      for(let i=0;i<3;i++){
        const dot=ball(bubble,(i-1)*.25,0,.12,.068,ink);
        animators.push(t=>dot.position.y=.06*Math.sin(t*5-i*.9));
      }
      const token=ball(root,side*1.17,0,0,.09,coral);
      animators.push(t=>token.position.y=.65*Math.sin(t*2.5));
    }
  }
  if(id==="slipvault"){
    // Sample the loop on Study's clock so it pauses offscreen and inside dialogs.
    const land=eases.outBack(1.4);
    const blocks=group(root);
    for(const side of [-1,1]){
      for(let i=-3;i<=3;i++){
        const x=i*.4,y=side*.99;
        box(blocks,x,y,0,.395,.32,.42,ink);
        box(blocks,x,y,.22,.34,.26,.045,Math.abs(i)===3?lemon:paper);
        if(i%2===0)box(blocks,x,y,.26,.11,.11,.04,ink).rotation.z=Math.PI/4;
      }
      for(const j of [-1,0,1])box(blocks,side*1.30,j*.55,0,.20,.54,.42,ink);
    }
    box(root,0,-.12,0,1.06,.22,.39,ink);
    box(root,0,-.09,.21,1,.08,.04,mint);
    for(const i of [-1,0,1])mesh(root,new T.ConeGeometry(.135,.30,4),i*.32,.14,.08,coral);
    const runner=group(root);
    box(runner,0,0,0,.34,.29,.23,paper);
    box(runner,0,0,.12,.31,.21,.05,ink);
    for(const side of [-1,1]){
      box(runner,side*.13,.17,0,.075,.13,.18,paper);
      box(runner,side*.061,.01,.155,.039,.076,.026,lemon);
    }
    box(runner,0,-.15,.04,.29,.055,.20,coral);
    const path=[[-1,-.63],[-1,.63],[1,.63],[1,-.63]];
    const trail=Array.from({length:5},()=>ball(root,0,0,.11,.055,mint));
    const coins=path.map(([x,y],i)=>{
      const [a,b]=path[(i+1)%4],coin=group(root,(x+a)/2,(y+b)/2,.1);
      disc(coin,0,0,0,.121,.055,lemon).rotation.x=Math.PI/2;
      box(coin,0,0,.036,.057,.057,.018,ink).rotation.z=Math.PI/4;
      return coin;
    });
    animators.push(t=>{
      const phase=(t%4),leg=Math.floor(phase),p=phase-leg;
      const [x,y]=path[leg],[a,b]=path[(leg+1)%4];
      const u=T.MathUtils.clamp((p-.13)/.63,0,1);
      runner.position.set(x+(a-x)*u,y+(b-y)*u,.1);
      runner.rotation.z=-leg*Math.PI/2;
      runner.scale.setScalar(.84+.16*land(Math.min(1,p*6)));
      trail.forEach((dot,j)=>{
        const v=Math.max(0,u-.065*(j+1));
        dot.position.set(x+(a-x)*v,y+(b-y)*v,.1);
        dot.scale.setScalar((1-j*.15)*Math.sin(Math.PI*u));
      });
      coins.forEach((coin,j)=>{
        const age=(phase-j+3.55)%4;
        coin.rotation.y=t*3+j;
        coin.scale.setScalar(age<.12?1-age/.12:land(T.MathUtils.clamp((age-.95)*3,0,1)));
      });
    });
  }
  root.userData.tick=t=>animators.forEach(fn=>fn(t));
  return root;
}

// Subdivide the 12 pentagons and 20 hexagons of a truncated icosahedron.
// Project the leather onto one sphere, rolling the edges gently into each seam.
function matchBall(){
 const ico=new T.IcosahedronGeometry(1,0),pos=ico.attributes.position;
 const corners=new Map(),faces=[];
 const cut=(a,b)=>a.clone().lerp(b,1/3).normalize();
 for(let i=0;i<pos.count;i+=3){
   const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,i+k));
   const hex=[];
   for(let j=0;j<3;j++){
     const a=v[j],b=v[(j+1)%3],key=a.toArray().join();
     const p=cut(a,b);hex.push(p,cut(b,a));
     if(!corners.has(key))corners.set(key,{a,points:[]});
     corners.get(key).points.push(p);
   }
   faces.push(hex);
 }
 ico.dispose();
 for(const {a,points} of corners.values()){
   const u=points[0].clone().sub(a).normalize(),v=a.clone().cross(u);
   const angle=p=>Math.atan2(p.dot(v),p.clone().sub(a).dot(u));
   faces.push(points.sort((p,q)=>angle(p)-angle(q)));
 }
 // Build each shared patch vertex once, then expand the triangles to keep
 // the original flat normals without allocating vectors per triangle.
 const steps=[0,.25,.5,.72,.87,.94,.975,.99,1];
 const edges=faces.reduce((sum,face)=>sum+face.length,0);
 const vertices=new Float32Array(edges*8*15*3*3),colors=new Float32Array(vertices.length);
 const point=new T.Vector3(),patch=new Float32Array(81*3),tones=new Float32Array(81*3);
 let offset=0;
 function emit(index){
   for(let i=index*3;i<index*3+3;i++){
     vertices[offset]=patch[i];
     colors[offset++]=tones[i];
   }
 }
 for(const face of faces){
   const center=face.reduce((acc,v)=>acc.add(v),new T.Vector3()).normalize();
   const tint=new T.Color(face.length===5?0x151620:0xfffdf6);
   for(let i=0;i<face.length;i++){
     const a=face[i],b=face[(i+1)%face.length];
     for(let j=0;j<steps.length;j++){
       const r=steps[j],seam=T.MathUtils.smoothstep(r,.94,1);
       const color=tint.clone().multiplyScalar(1-.91*seam);
       for(let k=0;k<=8;k++){
         const start=(j*9+k)*3;
         point.copy(a).lerp(b,k/8).lerp(center,1-r).normalize().multiplyScalar(.765-.009*seam).toArray(patch,start);
         color.toArray(tones,start);
       }
     }
     for(let j=0;j<8;j++)for(let k=0;k<8;k++){
       const p=j*9+k;
       emit(p);emit(p+9);emit(p+10);
       if(j){emit(p);emit(p+10);emit(p+1)}
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.BufferAttribute(vertices,3));
 geo.setAttribute("color",new T.BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.64}));
}
