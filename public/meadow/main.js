// AsciiLive contributors, CC BY-NC-SA 4.0. Portfolio adaptation: growth, wind and seed motion.
// Pusteblume – die Maus ist der Atem: Wer darüberstreicht, trägt die Schirmchen fort. Klick: ein kräftiger Windstoß. Danach wachsen sie nach.
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, atan2, min, max, PI, abs, exp, sqrt } = Math;
  const TONES = { silber: ["#5a8cff", "#030712", [0.42, 0.62, 1.0], [0.94, 0.97, 1.0], [0.30, 0.92, 0.72]], gold: ["#ffa028", "#0a0604", [1.0, 0.48, 0.10], [1.0, 0.94, 0.72], [0.50, 0.92, 0.36]], violett: ["#a050ff", "#07041a", [0.70, 0.28, 1.0], [0.96, 0.84, 1.0], [0.26, 0.82, 0.86]], rose: ["#ff4a8c", "#0d0409", [1.0, 0.24, 0.52], [1.0, 0.88, 0.92], [0.40, 0.90, 0.60]] };
  let R, S, T; const lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const smooth=x=>{x=AW.clamp(x,0,1);return x*x*(3-2*x)};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Wind travels through the meadow in height-normalized coordinates.
  const wakes=[];
  let previous;
  addEventListener('pointerleave',()=>previous=null);
  addEventListener('pointermove',e=>{
    if(reduced)return;
    const t=performance.now()/1000,x=e.clientX*1000/innerHeight,y=e.clientY*1000/innerHeight;
    if(previous && t-previous.t<.16){
      const dx=x-previous.x,dy=y-previous.y;
      const force=dx+.22*dy;
      const last=wakes[wakes.length-1];
      if(last && t-last.t<.05)last.force+=force;
      else wakes.push({x:(x+previous.x)/2,y:(y+previous.y)/2,t,force});
    }
    previous={x,y,t};
  },{passive:true});
  function windAt(x,y,now){
    let sum=0;
    for(const w of wakes){
      const dx=x-w.x,dy=y-w.y,d=sqrt(dx*dx+dy*dy);
      const age=now-w.t-d/820;
      if(age<=0 || age>=1.65 || d>=900)continue;
      const envelope=smooth(age/.38)*smooth((1.65-age)/1.27);
      sum+=w.force*envelope*exp(-d/275)*(1-d/900);
    }
    return Math.tanh(sum/230);
  }
  AW.run({
    colorMode: "rgb", props: { fps: 60, fontSize: 16, glow: 0.6, speed: 1, color: "silber", auto: true, code: true },
    init(s) {
      const color = TONES[s.props.color] ? s.props.color : "silber"; T = TONES[color]; R = AsciiRig(s, { bg: T[1], tint: T[0], seed: 17, freeMax: 15000, step: 7 }); if (!R.ok) return; const r = R.rnd, W = R.W, wide = W > 1250;
      S = { started:performance.now(),age:0, blades: [], heads: [], fly: [], last: -99, next: 4, gust: 0, waves: [] };
      for (const [x, y, q, n] of wide ? [[0.60, 380, 158, 230], [0.80, 560, 104, 130], [0.345, 610, 88, 110]] : [[0.56, 360, 150, 230], [0.20, 600, 88, 120], [0.84, 660, 74, 90]]) { const h = { delay:S.heads.length*.14, x: x * W, y, r: q, a: r() * 6, bx: x * W + (r() - 0.5) * 140, sw: 0, sv: 0, seeds: [] }; for (let i = 0; i < n; i++) { const v = 1 - (i + 0.5) / n * 2, w = i * 2.39996, e = sqrt(1 - v * v); h.seeds.push({ d: [cos(w) * e, v, sin(w) * e], g: 1, t: 0, l: 0.92 + r() * 0.16 }); } S.heads.push(h); }
      for (let i = 0; i < 150; i++) { const x = r() * W, h = 40 + r() * r() * 190, l = (r() - 0.5) * 90, n = Math.round(h / 8), b = 0.25 + 0.5 * r(); S.blades.push({x,h,l,b,n,phase:r()*6,chars:Array.from({length:n},()=>R.pick("/|(;"))}); }
      S.dust = Array.from({ length: 46 }, () => [r(), r(), r()]);
    },
    frame(s, t, dt) {
      if (!R.ok) return; s.clear(); dt = min(dt, 0.08); const r = R.rnd, m = s.mouse, W = R.W; R.begin(t); const mp = R.mouse(), sp = m.active ? hypot(m.vx, m.vy) : 0; if (m.active || m.clicks.length) S.last = t; const user = t - S.last < 8;
      let blow = null; if (user) { if (m.clicks.length) blow = [mp[0], mp[1]]; S.next = t + 8; } else if (s.props.auto !== false && t > S.next) { S.next = t + 6 + r() * 7; const h = S.heads[(r() * S.heads.length) | 0]; blow = [h.x + h.r * (1.2 + r() * 0.5) * (r() < 0.8 ? 1 : -1), h.y + (r() - 0.3) * h.r]; }
      if (blow) S.waves.push([blow[0], blow[1], t]); S.waves = S.waves.filter((q) => t - q[2] < 1.1);
      const breeze = -0.35 - 0.25 * sin(t * 0.23) - 0.15 * sin(t * 0.61); S.gust = lerp(S.gust, AW.clamp((user ? m.vx : 0) * 0.002, -1.5, 1.5), min(1, dt * 3)); R.wind[0] = 1 + abs(S.gust) * 1.5; R.wind[1] = breeze + S.gust;

      S.age=reduced?10:(performance.now()-S.started)/1000;
      const now=performance.now()/1000;
      while(wakes.length && now-wakes[0].t>2.8)wakes.shift();
      const grass=smooth(S.age/.75);
      for(const blade of S.blades){
        const {x,h,l,b,n,phase,chars}=blade;
        const local=windAt(x,1000-h*.78,now);
        const lean=l+h*(.055*sin(t*.84-x*.006)+.025*sin(t*1.13+phase)+.17*local);
        for(let j=0;j<n*grass;j++){
          const u=j/n;
          R.free(x+lean*u*u,1004-h*u,10.5,atan2(-h,2*lean*u),chars[j],...T[4],b*(.24+.78*u))
        }
      }
      const seed = (x, y, dx, dy, L, b, z, tuft) => { // Stiel, dann der Schirm aus feinen Strahlen
        const a = atan2(dy, dx), n = max(2, Math.round(L / 11)), c0 = mix(T[2], T[3], 0.25 * b), c1 = mix(T[2], T[3], 0.35 + 0.65 * b); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; R.free(x + dx * L * u, y + dy * L * u, 8.5 * z, a, "-", ...c0, (0.28 + 0.35 * u) * (0.3 + b)); } const tx = x + dx * L, ty = y + dy * L; for (let i = 0; i < tuft; i++) { const w = a + (i / (tuft - 1) - 0.5) * 2.5, q = 13 * z; R.free(tx + cos(w) * q, ty + sin(w) * q, 13 * z, w, i & 1 ? "~" : "-", ...c1, (0.30 + 0.75 * b)); } R.free(tx, ty, 10 * z, 0, "*", 1, 1, 1, 0.5 + 0.6 * b); };
      for (const h of S.heads) {
        const age=S.age-h.delay,grow=smooth(age/1.24),open=smooth((age-.58)/.98);
        const near = user ? max(0, 1 - hypot(mp[0] - h.x, mp[1] - h.y) / (h.r * 2.4)) : 0; h.sv += (-h.sw * 9 + (user ? m.vx * 0.10 * near : 0) + breeze * 30 + sin(t * 0.8 + h.a) * 14) * dt; h.sv *= exp(-dt * 1.6); h.sw += h.sv * dt; const cx = lerp(h.bx, h.x + h.sw * 1.6, grow), cy = lerp(1010, h.y + abs(h.sw) * 0.12, grow); h.cx = cx; h.cy = cy;
        const n = Math.round((1010 - cy) / 7.6); for (let i = 0; i < n; i++) { const u = i / n, x = lerp(cx, h.bx, u * u * (1.6 - 0.6 * u)), y = lerp(cy, 1010, u); for (const v of [-1, 0, 1]) R.free(x + v * 4.2 * (h.r / 158), y, 11, PI / 2, v ? "|" : "H", ...mix(T[4], [1, 1, 1], v === -1 ? 0.35 : 0), (v === -1 ? 0.8 : 0.38) * (1 - u * 0.55)); }
        if(open<.01)continue; const ca = cos(h.a + t * 0.10), sa = sin(h.a + t * 0.10), k = open*h.r / 158; let left = 0;
        for (const q of h.seeds) { if (q.g < 1) { q.t += dt; if (q.t > 9) q.g = min(1, q.g + dt * 0.28); if (q.g <= 0) continue; } else left++; const X = q.d[0] * ca + q.d[2] * sa, Z = -q.d[0] * sa + q.d[2] * ca, e = q.g * q.g * (3 - 2 * q.g), L = open*h.r*q.l*e, b = 0.16 + 0.84 * ((Z + 1) / 2) ** 1.4, sx = cx + X * 13 * k, sy = cy + q.d[1] * 13 * k, l = hypot(X, q.d[1]) || 1e-3; seed(sx, sy, X / l, q.d[1] / l, L * l, b * e * open, open*(0.62 + 0.35 * b) * (0.55 + k * 0.45), Z > 0.1 ? 7 : 5);
          if (open>.85 && q.g >= 1) { let f = 0, ax = 0, ay = 0; const px = cx + X * L, py = cy + q.d[1] * L; if (user && sp > 40) { const d = hypot(px - mp[0], py - mp[1]); if (d < 92 && r() < dt * (2 + sp * 0.02)) { f = 1; ax = m.vx * 0.35; ay = m.vy * 0.35; } } for (const w of S.waves) { const d = hypot(px - w[0], py - w[1]), rr = (t - w[2]) * 640; if (d < rr && d > rr - 640 * dt - 60 && d < 430 && r() < 0.62 - d / 900) { f = 1; const v = (420 - d * 0.6) * (0.25 + r() * 1.1); ax = (px - w[0]) / (d || 1) * v; ay = (py - w[1]) / (d || 1) * v - 50; } } if (!f && r() < dt * 0.0016) f = 1; if (f && S.fly.length < 420) { q.g = 0; q.t = r() * 3; S.fly.push({ x: px, y: py, vx: ax + (r() - 0.5) * 40, vy: ay - 26, a: atan2(-q.d[1], -X), w: 0, l: 10 + r() * 7, z: 0.72 + 0.4 * b, s: r() * 6, age: 0 }); } } }
        for (let i = 0; i < 46; i++) { const w = i * 2.4, d = sqrt(i / 46) * 15 * k; R.free(cx + cos(w) * d, cy + sin(w) * d, 11 * k + 2, w, R.idx["%"], ...mix(T[4], T[3], 0.45), 0.75); }
      }
      S.fly = S.fly.filter((q) => (q.age += dt) < q.l && q.x > -80 && q.x < W + 80 && q.y > -120); for (const q of S.fly) { if (user && m.active) { const dx = q.x - mp[0], dy = q.y - mp[1], d = hypot(dx, dy) || 1; if (d < 190) { const f = (1 - d / 190) * dt * 6; q.vx += (m.vx * 0.9 + dx / d * 60 - dy * 0.8) * f; q.vy += (m.vy * 0.9 + dy / d * 60 + dx * 0.8) * f; } } for (const w of S.waves) { const dx = q.x - w[0], dy = q.y - w[1], d = hypot(dx, dy) || 1; if (d < 380) { const f = (1 - d / 380) * 1500 * dt * exp(-(t - w[2]) * 5); q.vx += dx / d * f; q.vy += dy / d * f; } }
        const e = exp(-dt * 0.9), gx = windAt(q.x,q.y,now)*76+breeze * 95 + sin(t * 0.7 + q.s + q.y * 0.006) * 34, gy = -36 + sin(t * 0.9 + q.s * 2 + q.x * 0.005) * 26; q.vx = (q.vx - gx) * e + gx; q.vy = (q.vy - gy) * e + gy; q.x += (q.vx+18*sin(t*2.6+q.s))*dt; q.y += q.vy * dt; const want = PI / 2 + AW.clamp(q.vx * -0.004, -0.9, 0.9) + sin(t * 1.4 + q.s) * 0.2, da = atan2(sin(want - q.a), cos(want - q.a)); q.w += (da * 7 - q.w * 3) * dt; q.a += q.w * dt; const f = min(1, (q.l - q.age) / 2), dx = -cos(q.a), dy = -sin(q.a); seed(q.x - dx * 30 * q.z, q.y - dy * 30 * q.z, dx, dy, 42 * q.z, f * (0.75 + 0.25 * sin(t * 2 + q.s)), q.z, 9); R.free(q.x - dx * 34 * q.z, q.y - dy * 34 * q.z, 11 * q.z, q.a, "o", ...T[4], f); }
      for (const w of S.waves) { const a = t - w[2], rr = a * 420, n = 44; for (let i = 0; i < n; i++) { const e = i / n * 6.283; R.free(w[0] + cos(e) * rr, w[1] + sin(e) * rr, 11, e + PI / 2, "~", ...T[3], max(0, 0.7 - a * 0.65)); } }
      S.dust.forEach((d, i) => R.free((((d[0] - t * 0.005 * (0.3 + d[2])) % 1) + 1) % 1 * W, d[1] * 1000 + 14 * sin(t * 0.4 + i), 8 + d[2] * 7, 0, i % 3 ? "." : "+", ...T[3], 0.12 + 0.45 * sin(t * (0.5 + d[2]) + i) ** 2));
      const a = S.heads[0], b = S.heads[1]; R.spots = [[a.cx, a.cy, 280, 0.7*grass], [b.cx, b.cy, 180, 0.6*grass], [user ? mp[0] : -999, mp[1], 130, 0.6]]; R.end();
    },
  });
})();
