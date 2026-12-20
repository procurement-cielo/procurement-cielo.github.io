/* Dibujo: sketch-style symbol library (plan + elevation, real size in cm) and architectural textures.
   Pure drawing code: no app state. DBS.draw(ctx, key, view, opts) / DBS.tex(ctx, key, clipPath|null, box, opts) */
(function(){
/* ---------- seeded random ---------- */
/* how hand-made the drawing looks: 0 technical (precise) … 1 free; .5 = the classic sketch */
let HAND=.5;
function rng(s){s=(s>>>0)||1;return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- primitives (cm) ----------
 ['l',x1,y1,x2,y2]  line           ['r',x,y,w,h]  rectangle      ['rr',x,y,w,h,rad] rounded rect
 ['c',cx,cy,r]      circle         ['e',cx,cy,rx,ry] ellipse      ['a',cx,cy,r,a0,a1] arc (deg)
 ['p',[x,y,...],closed] polyline   ['s',[x,y,...],closed] smooth curve   ['d',cx,cy,r] dot   ['w',f] line weight factor */
const L=(a,b,c,d)=>['l',a,b,c,d],R=(x,y,w,h)=>['r',x,y,w,h],RR=(x,y,w,h,r)=>['rr',x,y,w,h,r],C=(x,y,r)=>['c',x,y,r],E=(x,y,rx,ry)=>['e',x,y,rx,ry],A=(x,y,r,a0,a1)=>['a',x,y,r,a0,a1],P=(pts,cl)=>['p',pts,!!cl],S=(pts,cl)=>['s',pts,!!cl],D=(x,y,r)=>['d',x,y,r],W=f=>['w',f],DS=on=>['ds',on];
const RC=(cx,cy,w,h)=>R(cx-w/2,cy-h/2,w,h);
/* move/rotate primitives (deg) */
function tr(list,dx,dy,deg){const a=(deg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);const f=(x,y)=>[x*c-y*s+dx,x*s+y*c+dy];const out=[];
  for(const q of list){const k=q[0];
    if(k==='l'){const p=f(q[1],q[2]),r=f(q[3],q[4]);out.push(['l',p[0],p[1],r[0],r[1]])}
    else if(k==='r'||k==='rr'){const [x,y,w,h]=[q[1],q[2],q[3],q[4]];if(k==='rr'&&deg%90===0){const p=f(x,y),r=f(x+w,y+h);out.push(['rr',Math.min(p[0],r[0]),Math.min(p[1],r[1]),Math.abs(r[0]-p[0]),Math.abs(r[1]-p[1]),q[5]]);continue}
      const pts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].flatMap(([u,v])=>f(u,v));out.push(['p',pts,true])}
    else if(k==='c'||k==='d'){const p=f(q[1],q[2]);out.push([k,p[0],p[1],q[3]])}
    else if(k==='e'){const p=f(q[1],q[2]);const sw=Math.abs(Math.round(deg/90))%2===1;out.push(['e',p[0],p[1],sw?q[4]:q[3],sw?q[3]:q[4]])}
    else if(k==='a'){const p=f(q[1],q[2]);out.push(['a',p[0],p[1],q[3],q[4]+(deg||0),q[5]+(deg||0)])}
    else if(k==='p'||k==='s'||k==='pk'){const pts=[];for(let i=0;i<q[1].length;i+=2)pts.push(...f(q[1][i],q[1][i+1]));out.push([k,pts,q[2]])}
    else out.push(q)}
  return out}
const fl=a=>a.flat();

/* ---------- sketch renderer ---------- */
/* o: {ov: overshoot (local units), lw: line width (local units), j: wobble (local units), seed, t: 0..1 progress} */
function sk(x,prims,o){const r=rng(o.seed||7);const t=o.t==null?1:o.t;const hf=HAND*2;o={...o,ov:(o.ov||0)*hf*(HAND>.5?1+(HAND-.5)*.8:1),j:(o.j||0)*hf};let wf=1;x.lineCap='round';x.lineJoin='round';
  const lw=()=>{x.lineWidth=o.lw*wf};
  const line=(a,b,c,d,noOv)=>{const dx=c-a,dy=d-b,len=Math.hypot(dx,dy);if(len<1e-6)return;const ux=dx/len,uy=dy/len;
    const ov=noOv?0:Math.min(o.ov,len*.22);const e0=ov*(.35+r()*(.5+HAND*.8)),e1=ov*(.35+r()*(.5+HAND*.8));
    const x0=a-ux*e0,y0=b-uy*e0,x1=c+ux*e1,y1=d+uy*e1;const bow=(r()-.5)*Math.min(len*.012,o.j*2.2);const mx=(x0+x1)/2-uy*bow,my=(y0+y1)/2+ux*bow;
    const j0=(r()-.5)*o.j*.5,j1=(r()-.5)*o.j*.5;
    x.beginPath();const N=Math.max(2,Math.ceil(10*t));x.moveTo(x0-uy*j0,y0+ux*j0);
    for(let i=1;i<=N;i++){const u=i/N*t;const ax=(1-u)*(1-u)*(x0-uy*j0)+2*(1-u)*u*mx+u*u*(x1-uy*j1),ay=(1-u)*(1-u)*(y0+ux*j0)+2*(1-u)*u*my+u*u*(y1+ux*j1);x.lineTo(ax,ay)}x.stroke();if(HAND>.62&&!noOv&&len>o.lw*8&&r()<(HAND-.62)*1.6){const k=(r()-.5)*o.lw*1.6,s0=r()*.25,s1=.7+r()*.3;x.save();x.globalAlpha*=.55;x.lineWidth=o.lw*wf*.7;x.beginPath();x.moveTo(a+dx*s0-uy*k,b+dy*s0+ux*k);x.quadraticCurveTo(mx-uy*k*1.6,my+ux*k*1.6,a+dx*s1-uy*k,b+dy*s1+ux*k);x.stroke();x.restore()}};
  const loop=(cx,cy,rx,ry,a0,sweep,over)=>{/* hand-drawn ellipse/arc */const hf_=HAND*2;const st=a0+(over?(r()-.5)*.6*hf_:0);const sw=sweep+(over?(.18+r()*.22)*hf_:0);const drift=(r()-.5)*.05*hf_;
    const N=Math.max(24,Math.ceil((rx+ry)/Math.max(o.lw,1e-3)*.25));const n=Math.max(2,Math.ceil(N*Math.abs(sw)/(Math.PI*2)*t));
    x.beginPath();for(let i=0;i<=n;i++){const u=i/n;const an=st+sw*u*t;const k=1+drift*u+(over?(r()-.5)*.004*hf_:0);const px=cx+Math.cos(an)*rx*k,py=cy+Math.sin(an)*ry*k;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()};
  const smooth=(pts,cl)=>{const n=pts.length/2;if(n<2)return;const P=[];for(let i=0;i<n;i++)P.push([pts[i*2]+(r()-.5)*o.j*.6,pts[i*2+1]+(r()-.5)*o.j*.6]);
    const get=i=>cl?P[(i+n)%n]:P[Math.max(0,Math.min(n-1,i))];const segs=cl?n:n-1;const lim=Math.max(1,Math.ceil(segs*t));x.beginPath();x.moveTo(P[0][0],P[0][1]);
    for(let i=0;i<lim;i++){const p0=get(i-1),p1=get(i),p2=get(i+1),p3=get(i+2);const fr=i===lim-1?(segs*t-i||1):1;const M=8;
      for(let k=1;k<=M*fr;k++){const u=k/M;const u2=u*u,u3=u2*u;const px=.5*((2*p1[0])+(-p0[0]+p2[0])*u+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*u2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*u3),py=.5*((2*p1[1])+(-p0[1]+p2[1])*u+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*u2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*u3);x.lineTo(px,py)}}
    if(cl&&t>=1){x.lineTo(P[0][0]+(P[1][0]-P[0][0])*.12,P[0][1]+(P[1][1]-P[0][1])*.12)}x.stroke()};
  lw();
  for(const q of prims){const k=q[0];
    if(k==='w'){wf=q[1];lw();continue}
    if(k==='ds'){x.setLineDash(q[1]?[o.lw*3.2,o.lw*2.6]:[]);continue}
    if(k==='l')line(q[1],q[2],q[3],q[4]);
    else if(k==='r'){const [X,Y,w,h]=[q[1],q[2],q[3],q[4]];line(X,Y,X+w,Y);line(X+w,Y,X+w,Y+h);line(X+w,Y+h,X,Y+h);line(X,Y+h,X,Y)}
    else if(k==='rr'){const [X,Y,w,h]=[q[1],q[2],q[3],q[4]];const rd=Math.min(q[5],w/2,h/2);line(X+rd,Y,X+w-rd,Y,1);line(X+w,Y+rd,X+w,Y+h-rd,1);line(X+w-rd,Y+h,X+rd,Y+h,1);line(X,Y+h-rd,X,Y+rd,1);
      if(rd>0){loop(X+w-rd,Y+rd,rd,rd,-Math.PI/2,Math.PI/2);loop(X+w-rd,Y+h-rd,rd,rd,0,Math.PI/2);loop(X+rd,Y+h-rd,rd,rd,Math.PI/2,Math.PI/2);loop(X+rd,Y+rd,rd,rd,Math.PI,Math.PI/2)}}
    else if(k==='c')loop(q[1],q[2],q[3],q[3],r()*6.28,Math.PI*2,1);
    else if(k==='e')loop(q[1],q[2],q[3],q[4],r()*6.28,Math.PI*2,1);
    else if(k==='a'){const a0=q[4]*Math.PI/180,a1=q[5]*Math.PI/180;loop(q[1],q[2],q[3],q[3],a0,a1-a0)}
    else if(k==='p'){const p=q[1],n=p.length/2;for(let i=0;i<n-1;i++)line(p[i*2],p[i*2+1],p[i*2+2],p[i*2+3]);if(q[2]&&n>2)line(p[n*2-2],p[n*2-1],p[0],p[1])}
    else if(k==='s')smooth(q[1],q[2]);
    else if(k==='d'){if(t>.6){x.beginPath();x.arc(q[1],q[2],q[3],0,7);x.fillStyle=x.strokeStyle;x.fill()}}
    else if(k==='pw'){const p=q[1];x.beginPath();x.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.closePath();x.save();x.fillStyle=q[2]||'#fff';x.globalAlpha=Math.min(1,t*1.4);x.fill();x.restore()}
    else if(k==='pk'){if(t>.35){const p=q[1];x.beginPath();x.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.closePath();x.save();x.fillStyle=x.strokeStyle;x.globalAlpha*=q[2]*Math.min(1,(t-.35)*2.5);x.fill();x.restore()}}
    else if(k==='pf'){if(t>.6){const p=q[1];x.beginPath();x.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.closePath();x.fillStyle=x.strokeStyle;x.fill()}}
    else if(k==='t'){if(t>.6){x.save();x.fillStyle=x.strokeStyle;x.font=`600 ${q[4]}px Montserrat,system-ui,sans-serif`;x.textBaseline='bottom';x.fillText(q[3],q[1],q[2]);x.restore()}}}x.setLineDash([])}

/* bounding box of primitives */
function bbox(prims){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(x,y)=>{x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)};
  for(const q of prims){const k=q[0];if(k==='l'){add(q[1],q[2]);add(q[3],q[4])}else if(k==='r'||k==='rr'){add(q[1],q[2]);add(q[1]+q[3],q[2]+q[4])}else if(k==='c'||k==='d'){add(q[1]-q[3],q[2]-q[3]);add(q[1]+q[3],q[2]+q[3])}else if(k==='e'){add(q[1]-q[3],q[2]-q[4]);add(q[1]+q[3],q[2]+q[4])}
    else if(k==='a'){const a0=q[4],a1=q[5];for(let a=a0;a<=a1+.01;a+=Math.max(1,(a1-a0)/24))add(q[1]+Math.cos(a*Math.PI/180)*q[3],q[2]+Math.sin(a*Math.PI/180)*q[3])}else if(k==='p'||k==='s'||k==='pf'||k==='pw'||k==='pk'){for(let i=0;i<q[1].length;i+=2)add(q[1][i],q[1][i+1])}}
  return x0>x1?[0,0,1,1]:[x0,y0,x1-x0,y1-y0]}

/* ---------- reusable parts ---------- */
const chairP=()=>[P([-22,-18,22,-18,22,25,-22,25],1),P([-24,-26,24,-26,24,-18,-24,-18],1)];
const sofaP=(w,n)=>{const h=w>100?45:45;const o=[RR(-w/2,-45,w,90,8),L(-w/2+12,-25,w/2-12,-25),L(-w/2+12,-25,-w/2+12,45),L(w/2-12,-25,w/2-12,45)];for(let i=1;i<n;i++){const x=-w/2+12+(w-24)*i/n;o.push(L(x,-25,x,40))}return o};
const sofaE=w=>[RR(-w/2,-62,15,52,5),RR(w/2-15,-62,15,52,5),RR(-w/2+15,-86,w-30,32,6),RR(-w/2+15,-56,w-30,16,4),L(-w/2,-10,w/2,-10),L(-w/2+7,-10,-w/2+7,0),L(w/2-7,-10,w/2-7,0)];
const tableE=w=>[R(-w/2,-75,w,4),L(-w/2+6,-71,-w/2+6,0),L(w/2-6,-71,w/2-6,0)];
/* parametric dining: one chair every ~60 cm of table edge */
const diningP=(w,h)=>{const o=[R(-w/2,-h/2,w,h)];const n=Math.max(1,Math.floor((w+8)/60));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;o.push(...tr(chairP(),x,-h/2-23,0),...tr(chairP(),x,h/2+23,180))}
  const m=h>=70?Math.max(1,Math.floor((h+8)/62)):0;for(let i=0;i<m;i++){const y=-h/2+h*(i+.5)/m;o.push(...tr(chairP(),-w/2-23,y,-90),...tr(chairP(),w/2+23,y,90))}return o};
const roundP=w=>{const o=[C(0,0,w/2)];const n=Math.max(2,Math.floor(Math.PI*w/62));for(let i=0;i<n;i++){const a=i/n*Math.PI*2-Math.PI/2;o.push(...tr(chairP(),Math.cos(a)*(w/2+23),Math.sin(a)*(w/2+23),a*180/Math.PI+90))}return o};
const bedP=(w,l)=>{const o=[R(-w/2,-l/2,w,l),R(-w/2,-l/2-6,w,6)];const n=w>=120?2:1;const pw=(w-24-(n-1)*6)/n;for(let i=0;i<n;i++)o.push(RR(-w/2+12+i*(pw+6),-l/2+8,pw,34,8));o.push(L(-w/2,-l/2+56,w/2,-l/2+56),L(w/2-38,-l/2+56,w/2,-l/2+88),W(.6),L(-w/2+10,-l/2+70,w/2-50,-l/2+70),W(1));return o};
const bedE=(w,l)=>[RR(-l/2,-56,l,22,6),R(-l/2,-34,l,24),R(-l/2-6,-112,6,112),S([-l/2+4,-58,-l/2+20,-70,-l/2+52,-68,-l/2+60,-58],0),L(-l/2+5,-10,-l/2+5,0),L(l/2-5,-10,l/2-5,0)];
const cloud=(cx,cy,rx,ry,n,amp,seed)=>{const r=rng(seed);const pts=[];const N=n*4;for(let i=0;i<N;i++){const a=i/N*Math.PI*2;const lobe=Math.abs(Math.sin(a*n/2));const k=1-amp+amp*lobe*(.85+r()*.3);pts.push(cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k)}return S(pts,1)};
const treeP=(d,seed)=>{const r=d/2;const rnd=rng(seed);const o=[cloud(0,0,r,r,11,.09,seed),W(.55),C(0,0,Math.max(6,r*.06))];for(let i=0;i<6;i++){const a=i/6*6.28+rnd()*.5;o.push(S([Math.cos(a)*r*.08,Math.sin(a)*r*.08,Math.cos(a+.2)*r*.4,Math.sin(a+.2)*r*.4,Math.cos(a-.05)*r*.62,Math.sin(a-.05)*r*.62],0))}o.push(W(1));return o};
const palmP=(d)=>{const r=d/2;const o=[C(0,0,12)];for(let i=0;i<8;i++){const a=i/8*6.28+.2;const c=Math.cos(a),s=Math.sin(a),px=-s,py=c;o.push(S([c*12,s*12,c*r*.55+px*r*.12,s*r*.55+py*r*.12,c*r+px*r*.05,s*r+py*r*.05],0));o.push(W(.5));for(let k=1;k<5;k++){const u=k/5;const bx=c*r*u+px*r*.1*u,by=s*r*u+py*r*.1*u;o.push(L(bx,by,bx+(c*.5+px)*r*.16,by+(s*.5+py)*r*.16),L(bx,by,bx+(c*.5-px)*r*.13,by+(s*.5-py)*r*.13))}o.push(W(1))}return o};
const shrubP=(d,seed)=>[cloud(0,0,d/2,d/2,8,.14,seed),W(.5),cloud(0,0,d*.25,d*.25,6,.2,seed+3),W(1)];
const shrubE=(w,h,seed)=>{const c=cloud(0,-h/2,w/2,h/2,8,.14,seed);const pts=c[1].filter((_,i)=>true);/* flatten the bottom */for(let i=1;i<pts.length;i+=2)pts[i]=Math.min(pts[i],0);return [S(pts,1),L(-w/2-8,0,w/2+8,0)]};

/* ---------- people (scale figures, sketch silhouettes) ---------- */
const scl=(list,f,dx,dy)=>list.map(q=>{dx=dx||0;dy=dy||0;const k=q[0];if(k==='l')return ['l',q[1]*f+dx,q[2]*f+dy,q[3]*f+dx,q[4]*f+dy];if(k==='c'||k==='d')return [k,q[1]*f+dx,q[2]*f+dy,q[3]*f];if(k==='e')return ['e',q[1]*f+dx,q[2]*f+dy,q[3]*f,q[4]*f];if(k==='p'||k==='s'||k==='pk')return [k,q[1].map((v,i)=>v*f+(i%2?dy:dx)),q[2]];if(k==='r')return ['r',q[1]*f+dx,q[2]*f+dy,q[3]*f,q[4]*f];if(k==='a')return ['a',q[1]*f+dx,q[2]*f+dy,q[3]*f,q[4],q[5]];return q});
/* ---------- people v2: simple filled silhouettes + loose open strokes ---------- */
const chk=(P,it,cl)=>{let p=P;for(let k=0;k<it;k++){const q=[];const n=p.length;const m=cl?n:n-1;if(!cl)q.push(p[0]);for(let i=0;i<m;i++){const a=p[i],b=p[(i+1)%n];q.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}if(!cl)q.push(p[n-1]);p=q}return p};
const PK=(P,al)=>['pk',P.flat(),al==null?.9:al];
const ell=(cx,cy,rx,ry,n,a0)=>{const q=[];n=n||14;for(let i=0;i<n;i++){const t=(a0||0)+i/n*Math.PI*2;q.push([cx+Math.cos(t)*rx,cy+Math.sin(t)*ry])}return q};
function figE(o){o=o||{};const k=(o.h||172)/172,r=rng(o.seed||5),dx=o.dx||0;const V=(x,y)=>[x*k+dx,y*k];const out=[];const ln=o.lean||0;const fl=o.fl||0;
  const hem=o.hem||-62,hw=o.hw||15,sw=o.sw||17;
  if(o.sit){const B=[[-4,-110],[-14,-104],[-15,-84],[-13,-62],[-8,-52],[8,-54],[11,-66],[13,-86],[13,-104],[5,-110]];out.push(PK(chk(B.map(p=>V(...p)),3,true)));
    out.push(PK([V(-8,-58),V(30,-56),V(31,-46),V(-6,-46)]),PK([V(24,-52),V(32,-52),V(30,-2),V(36,0),V(27,0),V(25,-4)]));
    out.push(PK(ell(2*k+dx,-121*k,7.5*k,9.5*k,14)),PK([V(-1,-113),V(4,-113),V(3,-108),V(-1,-108)]));
    out.push(W(.6),L(...V(-16,-46),...V(38,-46)),L(...V(-14,-46),...V(-17,-104)),L(...V(-12,-46),...V(-13,0)),L(...V(34,-46),...V(35,0)),W(.75),S(chk(B,1,true).map(p=>V(p[0]+1.4,p[1]-1)).flat(),0),L(...V(-24,0),...V(46,0)),W(1));return out}
  const B=[[-4+ln,-147],[-sw+ln*.9,-140],[-sw-1.5+ln*.7,-120],[-hw+.5+ln*.4,-94],[-hw-fl+ln*.15,hem+4],[-hw*.35,hem+(o.hb||1)],[hw*.35,hem-1.5],[hw+fl+ln*.15,hem+3],[hw-.5+ln*.4,-94],[sw+1.5+ln*.7,-120],[sw+ln*.9,-140],[4+ln,-147]];
  const legs=o.walk?[[-5,hem+2,-17,0],[5,hem+2,14,0]]:[[-5,hem+2,-4.5,0],[4.5,hem+2,4,0]];
  legs.forEach(([x0,y0,x1,y1],i)=>{const Lg=Math.hypot(x1-x0,y1-y0)||1,nx=-(y1-y0)/Lg,ny=(x1-x0)/Lg;const w0=o.dress?2.2:3.4,w1=1.3;out.push(PK([V(x0+nx*w0,y0+ny*w0),V(x1+nx*w1,y1+ny*w1),V(x1+4,0),V(x1-nx*w1,y1-ny*w1),V(x0-nx*w0,y0-ny*w0)]))});
  out.push(PK(chk(B.map(p=>V(...p)),3,true)));
  out.push(PK([V(-2.6+ln,-151),V(2.6+ln,-151),V(3.2+ln,-145),V(-3.2+ln,-145)]),PK(ell((ln*.95)*k+dx,-158*k,7.4*k,9.4*k,16)));
  if(o.hair)out.push(PK(ell((ln-2.5)*k+dx,-160*k,7.8*k,8.6*k,14),.95),PK([V(ln-8,-158),V(ln-6,-140),V(ln-2,-146)]));
  if(o.bag)out.push(PK([V(sw+1,-96),V(sw+11,-96),V(sw+12,-80),V(sw,-80)]),W(.6),S([...V(sw-1,-118),...V(sw+5,-104),...V(sw+6,-96)],0),W(1));
  /* the loose pen: an outline that drifts off the fill, a shoulder flick, legs re-drawn, the ground */
  const Bo=chk(B,1,true).map(p=>V(p[0]+(r()-.5)*2.2+1.2,p[1]+(r()-.5)*1.6-1));const cut=Math.floor(Bo.length*(.55+r()*.25));
  out.push(W(.72),S(Bo.slice(0,cut).flat(),0),S(Bo.slice(cut+2).flat(),0),L(...V(-sw-3+ln,-139),...V(-sw*.2+ln,-141.5)));
  legs.forEach(([x0,y0,x1,y1])=>out.push(L(...V(x0+.8,y0+6),...V(x1+.6,y1-1))));
  out.push(W(.55),L(...V(-hw*.2,hem+8),...V(hw*.1,-100)),W(.8),L(...V(-16-(o.walk?8:0),0),...V(18+(o.walk?6:0),0)),W(1));return out}
const dogE=(x0)=>[PK(chk([[x0-22,-30],[x0+6,-31],[x0+10,-36],[x0+16,-37],[x0+18,-31],[x0+12,-27],[x0+8,-22],[x0-20,-21],[x0-25,-26]],2,true)),W(.75),L(x0-18,-22,x0-21,0),L(x0-12,-22,x0-10,0),L(x0+2,-23,x0+1,0),L(x0+7,-23,x0+9,0),S([x0-23,-28,x0-30,-34,x0-33,-31],0),W(1)];
const manE=()=>figE({seed:5,sw:18,hw:15,hem:-64});
const womanE=()=>figE({seed:8,sw:15,hw:20,hem:-50,fl:3,dress:1,hair:1,bag:1});
const walkE=()=>figE({seed:11,sw:17,hw:14,hem:-68,lean:5,walk:1});
const sitE=()=>figE({seed:4,sit:1});
const childE=()=>figE({seed:9,h:112,sw:17,hw:16,hem:-66});
const coupleE=()=>[...figE({seed:21,sw:17,hw:15,hem:-62,dx:-13}),...figE({seed:22,sw:14,hw:19,hem:-50,fl:3,dress:1,hair:1,dx:13,h:162})];
const dogWalkE=()=>[...figE({seed:31,sw:15,hw:19,hem:-52,fl:2,dress:1,hair:1,lean:-3}),W(.6),S([16,-120,26,-92,40,-62,52,-36],0),W(1),...dogE(62)];

/* ---------- vegetation v2: pen-and-ink, loose and scribbly ---------- */
/* bumpy foliage outline, drawn as 2–3 open runs so it never looks traced */
function bumpy(cx,cy,rx,ry,r,bump,gaps){/* cloud outline: a chain of scallops of uneven size */const P=[];let t=r()*6.28;const t1=t+Math.PI*2;const amp=Math.max(.04,bump*.9);while(t<t1-.05){const sp=Math.min(t1-t,(.22+r()*.38)*(1.2-amp));const a_=amp*(.5+r()*.9)*Math.min(1,sp*2.2);for(let j=0;j<5;j++){const u=j/5,an=t+sp*u;const k=1+a_*Math.sin(Math.PI*u)*.55;P.push([cx+Math.cos(an)*rx*k,cy+Math.sin(an)*ry*k])}t+=sp}
  const out=[];const g=gaps||2;const per=Math.floor(P.length/g);for(let s_=0;s_<g;s_++){const a=s_*per+(s_?Math.floor(r()*2):0),b=Math.min(P.length,s_*per+per+1);const seg=P.slice(a,b);if(s_===g-1)seg.push(P[0],P[1]);out.push(S(seg.flat(),0))}return {o:out,P}}
const inEll=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<1;
function foliageMarks(cx,cy,rx,ry,r,dens){const o=[W(.5)];/* inner leaf masses: a few scallop arcs opening down */const m=Math.min(12,Math.round(dens*(rx+ry)/55));for(let i=0;i<m;i++){const a=r()*6.28,d=Math.sqrt(r())*.62;const x=cx+Math.cos(a)*rx*d,y=cy+Math.sin(a)*ry*d;const R=Math.min(rx,ry)*(.12+r()*.1);o.push(A(x,y,R,200+r()*20,330+r()*20))}
  /* shade: clusters of short parallel strokes, heavier low and to the right */const n=Math.min(34,Math.round(dens*(rx+ry)/28));for(let i=0;i<n;i++){const x=cx+(r()*1.6-.5)*rx*.8,y=cy+(r()*1.5-.4)*ry*.75;if(!inEll(x,y,cx,cy,rx*.9,ry*.9))continue;const l=Math.min(rx,ry)*(.09+r()*.08),k=3+Math.floor(r()*4),g=l*.32;for(let j=0;j<k;j++){const xx=x+j*g,yy=y+j*g*.15;if(inEll(xx,yy,cx,cy,rx*.92,ry*.92))o.push(L(xx,yy,xx-l*.35,yy+l))}}o.push(W(1));return o}
function trunkE(h,top,tw,r,forks){const o=[S([-tw*1.7,0,-tw*.95,-h*.06,-tw*.8,top*.5,-tw*.55,top],0),S([tw*1.7,0,tw*1.05,-h*.07,tw*.85,top*.5,tw*.6,top],0),W(.55)];for(let i=0;i<3;i++){const y=top*(.25+i*.18)+(r()-.5)*6;o.push(L(-tw*.85,y,tw*.7,y-2.5))}o.push(W(1));
  for(let i=0;i<(forks==null?3:forks);i++){const s=i%2?1:-1;const x1=s*tw*(2.5+r()*4),y1=top-(r()*.6+.4)*Math.abs(top)*.25;o.push(S([s*tw*.3,top+8,s*tw*1.2,top-6,x1,y1],0))}return o}
function tufts(w,r,n){const o=[W(.6)];for(let i=0;i<n;i++){const x=(r()*2-1)*w;for(let j=0;j<3;j++){const a=(j-1)*.45+(r()-.5)*.3;const l=4+r()*6;o.push(L(x+j*1.2,0,x+j*1.2+Math.sin(a)*l,-Math.cos(a)*l))}}o.push(W(1));return o}
function ground(w,r){return [W(.8),L(-w*.5,0,w*.5,0),W(.5),L(-w*.3,2.5,w*.2,2.5),W(1),...tufts(w*.35,r,5)]}
/* elevation trees */
function vTreeE(w,h,seed,kind){const r=rng(seed);const o=[];
  if(kind==='ball'||kind==='clu'){const tw=Math.max(3,w*.025);if(kind==='ball'){const R=w*.42,cy=-h+R;o.push(L(-tw,0,-tw*.6,cy+R*.9),L(tw,0,tw*.6,cy+R*.9),C(0,cy,R),W(.5));for(let i=0;i<9;i++){const a=-.9+i*.16;const x0=Math.cos(a)*R*.4,y0=cy+Math.sin(a+.9)*R*.1;const x=R*(.25+i*.075);const yy=Math.sqrt(Math.max(0,R*R-x*x));o.push(L(x,cy-yy*.85,x-R*.05,cy+yy*.85))}o.push(W(1))}
    else{const B_=[[0,-h*.82,w*.2],[-w*.2,-h*.62,w*.19],[w*.2,-h*.64,w*.18],[-w*.05,-h*.45,w*.17],[w*.1,-h*.9,w*.13]];o.push(L(-tw,0,-tw*.5,-h*.4),L(tw,0,tw*.5,-h*.38));B_.forEach(([x,y,R])=>{o.push(C(x,y,R),W(.5));for(let i=0;i<5;i++){const xx=x+R*(.35+i*.13);const yy=Math.sqrt(Math.max(0,R*R-(xx-x)**2));o.push(L(xx,y-yy*.7,xx-R*.04,y+yy*.85))}o.push(W(1))})}
    o.push(...ground(w*.8,r));return o}
  if(kind==='umb'){const cy=-h*.82,rx=w/2,ry=h*.075;const b=bumpy(0,cy,rx,ry,r,.12,3);const tw=Math.max(6,w*.018);o.push(...trunkE(h,cy+ry*.6,tw,r,0));[-1,1,-.4,.5].forEach(s=>o.push(S([s*tw*.4,-h*.45,s*rx*.18,cy+ry*1.6,s*rx*.42,cy+ry*.6],0)));o.push(...b.o,W(.5));for(let i=0;i<Math.round(w/40);i++){const x=(r()*1.7-.8)*rx*.85,y=cy+ry*(.05+r()*.5);const l=ry*.55,k=3+Math.floor(r()*3);for(let j=0;j<k;j++)o.push(L(x+j*l*.35,y,x+j*l*.35-l*.3,y+l))}o.push(W(1),...ground(w*.6,r));return o}
  if(kind==='col'){const cy=-h*.56,rx=w/2,ry=h*.42;const pts=[];const n=18;for(let i=0;i<=n;i++){const u=i/n;const y=cy+ry-u*ry*2;pts.push([rx*Math.sin(Math.PI*Math.pow(u,.85))*(1+(r()-.5)*.08),y])}const Rt=pts.flatMap(p=>p),Lt=pts.slice().reverse().flatMap(p=>[-p[0]*(.94+r()*.1),p[1]]);
    o.push(L(-4,0,-3,cy+ry),L(4,0,3,cy+ry),S([...Rt,...Lt],0),W(.55),L(0,cy+ry,0,cy-ry*.9));for(let i=1;i<7;i++){const y=cy+ry-i*ry*2/7.5;const wd=rx*Math.sin(Math.PI*Math.pow(i/7.5,.85))*.85;o.push(S([0,y,wd*.6,y-ry*.08,wd,y-ry*.2],0),S([0,y+ry*.05,-wd*.6,y-ry*.04,-wd,y-ry*.15],0))}o.push(W(1),...ground(w*.9,r));return o}
  if(kind==='ban'){/* banana / heliconia: big striped blades */const base=-h*.05;const n=7;for(let i=0;i<n;i++){const a=-Math.PI/2+(i-(n-1)/2)*.38+(r()-.5)*.15;const Lf=h*(.55+r()*.4);const c=Math.cos(a),s=Math.sin(a);const sx=(i-(n-1)/2)*w*.025;const tip=[sx+c*Lf,base+s*Lf*.95];const mid=[sx+c*Lf*.5-s*0,base+s*Lf*.5];const wd=w*.07;o.push(L(sx,0,sx+c*Lf*.25,base+s*Lf*.25));
      const nx=-s,ny=c;const P_=[[sx+c*Lf*.25,base+s*Lf*.25],[mid[0]+nx*wd,mid[1]+ny*wd],tip,[mid[0]-nx*wd*.8,mid[1]-ny*wd*.8]];o.push(S([...P_.flat(),P_[0][0],P_[0][1]],0),W(.5),L(P_[0][0],P_[0][1],tip[0],tip[1]));for(let j=1;j<6;j++){const u=.25+j*.12;const px=sx+c*Lf*u,py=base+s*Lf*u;const ww=wd*Math.sin(Math.PI*(u-.25)/.75)*.9;const sd=j%2?1:-1;o.push(L(px,py,px+nx*ww*sd+c*ww*.5,py+ny*ww*sd+s*ww*.5))}o.push(W(1))}o.push(...ground(w*.7,r));return o}
  /* scribble crown (round, tall or two-tier) */
  const tiers=kind==='two'?[[-h*.74,h*.2,w*.4],[-h*.42,h*.13,w*.33]]:[[-h*(kind==='tall'?.6:.62),h*(kind==='tall'?.38:.34),w/2]];const tw=Math.max(5,w*.032);const lowY=Math.max(...tiers.map(t=>t[0]+t[1]*.6));
  o.push(...trunkE(h,lowY,tw,r,3));tiers.forEach(([cy,ry,rx])=>{const b=bumpy(0,cy,rx,ry,r,.28,2);o.push(...b.o,...foliageMarks(0,cy,rx,ry,r,2.2))});o.push(...ground(w*.75,r));return o}
/* isometric trees: crown as a volume seen from 3/4 above (front rim of the crown, top cap, shade below), ground ring + drip-line shadow */
const IX=1.2247,IY=.7071;
function isoArc(cx,cy,R,a0,a1,r,bump){const q=[];const n=Math.max(8,Math.round((a1-a0)*R/14));for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n;const k=1+(bump?Math.sin(Math.PI*((i*3/n*R/40)%1))*bump:0);q.push(cx+Math.cos(t)*R*IX*k,cy+Math.sin(t)*R*IY*k)}return S(q,0)}
function isoShade(cx,cy,R,ry,r,n){const o=[W(.45)];for(let i=0;i<n;i++){const a=.15+r()*2.6,d=.35+r()*.55;const x=cx+Math.cos(a)*R*d*.95,y=cy+Math.sin(a)*ry*d*.9;const l=Math.min(R,ry)*(.08+r()*.07),k=3+Math.floor(r()*3),g=l*.34;for(let j=0;j<k;j++){const xx=x+j*g,yy=y+j*g*.58;if(((xx-cx)/R)**2+((yy-cy)/ry)**2<.86)o.push(L(xx,yy,xx-l*.3,yy+l))}}o.push(W(1));return o}
function isoGround(R,tw,r){const o=[W(.4),DS(1),E(0,0,R*IX*.92,R*IY*.92),DS(0),W(.35)];for(let i=0;i<Math.round(R/12);i++){const t=.2+r()*2.4,d=.3+r()*.6;const x=Math.cos(t)*R*IX*.9*d,y=Math.sin(t)*R*IY*.9*d;o.push(L(x,y,x+R*.14,y+R*.08))}o.push(W(.7),isoArc(0,0,tw*1.6,-.2,Math.PI+.2,r,0),W(1));return o}
function isoCrown(cy,R,ry,r,dens){/* outline (sphere-ish), front rim of the top cap, scallops on the cap, shade under the rim */const o=[];const b=bumpy(0,cy,R*1.04,ry,r,.26,2);o.push(...b.o);const rimY=cy-ry*.22;o.push(W(.7),isoArc(0,rimY,R*.76,.15,Math.PI-.15,r,.04),W(.5));for(let i=0;i<Math.round(4*dens);i++){const t=r()*6.28,d=Math.sqrt(r())*.6;const x=Math.cos(t)*R*IX*.6*d,y=rimY+Math.sin(t)*R*IY*.5*d-ry*.05;const rr=R*(.1+r()*.07);o.push(A(x,y,rr,200+r()*20,330+r()*20))}o.push(W(1),...isoShade(0,rimY+ry*.38,R*.95,ry*.55,r,Math.round(10*dens)));return o}
function vTreeI(w,h,seed,kind){if(kind==='ban')return vTreeE(w,h,seed,kind);const r=rng(seed);const R=w/2;const o=[];const tw=Math.max(5,w*.03);
  if(kind==='ball'||kind==='clu'){const B_=kind==='ball'?[[0,-h+R*.84,R*.84]]:[[0,-h*.8,w*.2],[-w*.19,-h*.6,w*.19],[w*.2,-h*.62,w*.18],[w*.02,-h*.47,w*.17],[w*.08,-h*.9,w*.13]];const tb=Math.max(...B_.map(q=>q[1]+q[2]*.8));o.push(...isoGround(R*.8,tw*.7,r),L(-tw*.7,0,-tw*.5,tb),L(tw*.7,0,tw*.5,tb));B_.forEach(([x,y,Rb])=>{o.push(C(x,y,Rb),W(.6),isoArc(x,y-Rb*.12,Rb*.78,.15,Math.PI-.15,r,0),W(1),...isoShade(x,y+Rb*.3,Rb*.85,Rb*.5,r,4))});return o}
  if(kind==='umb'){const cy=-h*.84,th=h*.1;o.push(...isoGround(R,tw*1.4,r),...trunkE(h,cy+th,tw*1.3,r,0));[-1,1,-.4,.5].forEach(s=>o.push(S([s*tw*.4,-h*.45,s*R*.2,cy+th*1.4,s*R*.45,cy+th*.7],0)));const top=bumpy(0,cy,R*IX,R*IY,r,.14,2);o.push(...top.o);o.push(isoArc(0,cy+th,R*.98,.05,Math.PI-.05,r,0),L(R*IX*.99,cy+th*.05,R*IX*.99,cy+th*.9),L(-R*IX*.99,cy+th*.05,-R*IX*.99,cy+th*.9));o.push(...isoShade(0,cy+th*1.1,R*IX*.9,R*IY*.6,r,14));o.push(W(.5));for(let i=0;i<7;i++){const t=r()*6.28,d=Math.sqrt(r())*.7;o.push(A(Math.cos(t)*R*IX*d,cy+Math.sin(t)*R*IY*d,R*(.08+r()*.05),200,330))}o.push(W(1));return o}
  if(kind==='col'){const cy=-h*.56,ry=h*.42;o.push(...isoGround(R*1.1,4,r),L(-4,0,-3,cy+ry),L(4,0,3,cy+ry));const pts=[];const n=18;for(let i=0;i<=n;i++){const u=i/n;pts.push([R*Math.sin(Math.PI*Math.pow(u,.85))*(1+(r()-.5)*.08),cy+ry-u*ry*2])}o.push(S([...pts.flatMap(p=>p),...pts.slice().reverse().flatMap(p=>[-p[0]*(.94+r()*.1),p[1]])],0),W(.55));for(let i=1;i<6;i++){const u=i/6.5;const wd=R*Math.sin(Math.PI*Math.pow(u,.85))*.9;o.push(isoArc(0,cy+ry-u*ry*2,wd/IX,.2,Math.PI-.2,r,.05))}o.push(W(1),...isoShade(R*.2,cy+ry*.2,R*.6,ry*.6,r,8));return o}
  const tiers=kind==='two'?[[-h*.74,h*.2,w*.4],[-h*.42,h*.13,w*.33]]:[[-h*(kind==='tall'?.6:.62),h*(kind==='tall'?.38:.34),w/2]];const lowY=Math.max(...tiers.map(t=>t[0]+t[1]*.6));
  o.push(...isoGround(R,tw,r),...trunkE(h,lowY,tw,r,3));tiers.forEach(([cy,ry,rx])=>o.push(...isoCrown(cy,rx,ry,r,kind==='two'?1.2:2)));return o}
/* plan trees: scribbly crown seen from above */
function vTreeP(d,seed,kind){const r=rng(seed);const R=d/2;const o=[];
  if(kind==='ball'){o.push(C(0,0,R),W(.5));for(let i=0;i<7;i++){const x=R*(.2+i*.1);const yy=Math.sqrt(Math.max(0,R*R-x*x));o.push(L(x,-yy*.9,x-R*.06,yy*.9))}o.push(C(0,0,R*.06),W(1));return o}
  if(kind==='clu'){[[0,0,.55],[-.35,-.3,.45],[.4,-.2,.4],[-.2,.4,.42],[.35,.38,.38]].forEach(([x,y,s])=>o.push(C(x*R,y*R,s*R)));return o}
  if(kind==='ban'){for(let i=0;i<8;i++){const a=i/8*6.28+r()*.3;const c=Math.cos(a),s=Math.sin(a);const Lf=R*(.75+r()*.25);o.push(S([0,0,c*Lf*.5-s*R*.12,s*Lf*.5+c*R*.12,c*Lf,s*Lf,c*Lf*.5+s*R*.1,s*Lf*.5-c*R*.1,0,0],0),W(.5),L(0,0,c*Lf,s*Lf),W(1))}return o}
  const b=bumpy(0,0,R,R,r,kind==='umb'?.2:.08,2);o.push(...b.o,...foliageMarks(0,0,R,R,r,1.5),W(.5));for(let i=0;i<5;i++){const a=i/5*6.28+r();o.push(S([0,0,Math.cos(a+.2)*R*.25,Math.sin(a+.2)*R*.25,Math.cos(a)*R*.55,Math.sin(a)*R*.55],0))}o.push(W(1),C(0,0,Math.max(4,R*.05)));return o}
/* shrubs, grasses */
const bushE=(w,h,seed)=>{const r=rng(seed);const o=[];const n=3;for(let i=0;i<n;i++){const cx=(i-1)*w*.28,rx=w*(.26+r()*.06),ry=h*(.42+r()*.12);const cy=-ry*.95;const b=bumpy(cx,cy,rx,ry,r,.3,1);o.push(...b.o,W(.5));for(let k=0;k<Math.round(w/12);k++){const x=cx+(r()*2-1)*rx*.8,y=cy+ry*(.2+r()*.6);o.push(L(x,y,x,y+ry*.25))}o.push(W(1))}o.push(...ground(w,r));return o};
const bushP=(d,seed)=>{const r=rng(seed);const o=[];[[0,0,.55],[-.4,.1,.38],[.38,-.12,.4]].forEach(([x,y,s])=>{const b=bumpy(x*d/2,y*d/2,s*d/2,s*d/2,r,.16,1);o.push(...b.o)});return o};
const grassE=(w,h,seed)=>{const r=rng(seed);const o=[W(.75)];const n=Math.round(w/3);for(let i=0;i<n;i++){const x=(r()*2-1)*w*.18;const a=(r()*2-1)*1.0;const l=h*(.45+r()*.55);const ex=x+Math.sin(a)*l,ey=-Math.cos(a)*l*.95;o.push(S([x,0,x+Math.sin(a)*l*.5,-Math.cos(a*.6)*l*.6,ex,ey],0))}o.push(W(1),...ground(w*.6,r));return o};
const grassP=(d,seed)=>{const r=rng(seed);const o=[W(.6)];for(let i=0;i<22;i++){const a=r()*6.28,l=d/2*(.5+r()*.5);o.push(S([0,0,Math.cos(a+.2)*l*.5,Math.sin(a+.2)*l*.5,Math.cos(a)*l,Math.sin(a)*l],0))}o.push(W(1));return o};
/* indoor pots */
function potE(w,ph,r){const t=w/2,b=w*.36;return [P([-t,-ph,t,-ph,b,0,-b,0],1),L(-t-2,-ph,t+2,-ph),L(-t,-ph+5,t,-ph+5),W(.8),L(-w*.9,0,w*.9,0),W(1)]}
function leafE(x,y,a,L_,wd,veins,notch){const c=Math.cos(a),s=Math.sin(a),nx=-s,ny=c;const P_=[[x,y],[x+c*L_*.35+nx*wd,y+s*L_*.35+ny*wd],[x+c*L_*.75+nx*wd*.7,y+s*L_*.75+ny*wd*.7],[x+c*L_,y+s*L_],[x+c*L_*.75-nx*wd*.7,y+s*L_*.75-ny*wd*.7],[x+c*L_*.35-nx*wd,y+s*L_*.35-ny*wd]];const o=[S([...P_.flat(),x,y],0)];if(veins){o.push(W(.5),L(x,y,x+c*L_*.9,y+s*L_*.9));for(let i=1;i<=veins;i++){const u=i/(veins+1);const px=x+c*L_*u,py=y+s*L_*u;const ww=wd*Math.sin(Math.PI*u)*.85;o.push(L(px,py,px+nx*ww+c*ww*.5,py+ny*ww+s*ww*.5),L(px,py,px-nx*ww+c*ww*.5,py-ny*ww+s*ww*.5))}o.push(W(1))}if(notch){o.push(W(.6));for(let i=1;i<=notch;i++){const u=.3+i*.15;const px=x+c*L_*u,py=y+s*L_*u;o.push(L(px+nx*wd*.85,py+ny*wd*.85,px+nx*wd*.35+c*4,py+ny*wd*.35+s*4))}o.push(W(1))}return o}
function potPlantE(kind,seed){const r=rng(seed);const o=[];
  if(kind==='mon'){o.push(...potE(36,34,r));for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.42+(r()-.5)*.2;const L_=45+r()*45;const sx=Math.cos(a)*L_*.55,sy=-34+Math.sin(a)*L_*.6;o.push(S([0,-34,sx*.4,-34+(sy+34)*.6,sx,sy],0),...leafE(sx,sy,a+(r()-.5)*.6,24+r()*10,13,3,2))}return o}
  if(kind==='san'){o.push(...potE(30,30,r));for(let i=0;i<9;i++){const x=(i-4)*3.4;const a=-Math.PI/2+(i-4)*.07+(r()-.5)*.1;const L_=55+r()*45;const c=Math.cos(a),s=Math.sin(a);const wd=3.4;o.push(S([x-wd,-30,x+c*L_*.6-wd*.6,-30+s*L_*.6,x+c*L_,-30+s*L_,x+c*L_*.6+wd*.6,-30+s*L_*.6,x+wd,-30],0),W(.5));for(let j=1;j<5;j++){const u=j/5;o.push(L(x+c*L_*u-wd*.6,-30+s*L_*u,x+c*L_*u+wd*.6,-30+s*L_*u-3))}o.push(W(1))}return o}
  if(kind==='fic'){o.push(...potE(40,38,r),L(-1.5,-38,-1,-150),L(1.5,-38,1,-150));for(let i=0;i<11;i++){const y=-70-i*9-r()*4;const sd=i%2?1:-1;const a=-Math.PI/2+sd*(.7+r()*.5);o.push(...leafE(sd*1.5,y,a,22+r()*8,11,2))}return o}
  if(kind==='are'){o.push(...potE(42,36,r));for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.3;const L_=120+r()*60;const c=Math.cos(a),s=Math.sin(a);const tip=[c*L_,-36+s*L_*.85];const mid=[c*L_*.45+(a>-Math.PI/2?6:-6),-36+s*L_*.75];o.push(S([0,-36,mid[0],mid[1],tip[0]+(c>0?14:-14),tip[1]+22],0),W(.5));for(let j=1;j<8;j++){const u=j/8;const px=(1-u)*(1-u)*0+2*(1-u)*u*mid[0]+u*u*(tip[0]+(c>0?14:-14)),py=(1-u)*(1-u)*-36+2*(1-u)*u*mid[1]+u*u*(tip[1]+22);const l=16*(1-u*.5);o.push(L(px,py,px-4,py+l),L(px,py,px+5,py+l*.9))}o.push(W(1))}return o}
  if(kind==='fern'){o.push(...potE(34,30,r));for(let i=0;i<10;i++){const a=-Math.PI+.25+i/9*(Math.PI-.5);const L_=40+r()*18;const c=Math.cos(a),s=Math.sin(a);const tip=[c*L_*1.2,-30+s*L_*.4+18];const mid=[c*L_*.6,-30+s*L_*.7];o.push(S([0,-32,mid[0],mid[1],tip[0],tip[1]],0),W(.5));for(let j=1;j<7;j++){const u=j/7;const px=2*(1-u)*u*mid[0]+u*u*tip[0],py=(1-u)*(1-u)*-32+2*(1-u)*u*mid[1]+u*u*tip[1];const l=7*(1-u*.6);o.push(L(px,py,px-l*.4,py-l),L(px,py,px+l*.4,py-l*.9))}o.push(W(1))}return o}
  if(kind==='cac'){o.push(...potE(30,28,r));const col=(x,y0,y1,wd)=>[S([x-wd,y0,x-wd,y1+wd,x,y1,x+wd,y1+wd,x+wd,y0],0),W(.5),L(x,y0,x,y1+3),L(x-wd*.5,y0,x-wd*.5,y1+wd*.6),L(x+wd*.5,y0,x+wd*.5,y1+wd*.6),W(1)];o.push(...col(0,-28,-120,8),...col(-18,-70,-100,5),L(-8,-62,-18,-70),...col(17,-80,-112,5),L(8,-74,17,-80));return o}
  if(kind==='hng'){o.push(L(0,-200,-14,-160),L(0,-200,14,-160),L(0,-200,0,-206),P([-16,-160,16,-160,11,-138,-11,-138],1));for(let i=0;i<6;i++){const x0=(i-2.5)*5;const len=50+r()*60;const pts=[];for(let j=0;j<=6;j++){const u=j/6;pts.push(x0+Math.sin(u*5+i)*6+(i-2.5)*u*4,-150+u*len)}o.push(S(pts,0));for(let j=1;j<6;j++){const px=pts[j*2],py=pts[j*2+1];o.push(...leafE(px,py,Math.PI/2+(j%2?.9:-.9),8,4,0))}}return o}
  /* default: leafy pot */o.push(...potE(36,36,r));for(let i=0;i<9;i++){const a=-Math.PI/2+(i-4)*.33+(r()-.5)*.2;const L_=30+r()*30;const sx=Math.cos(a)*L_*.6,sy=-36+Math.sin(a)*L_*.7;o.push(S([0,-36,sx*.5,-36+(sy+36)*.7,sx,sy],0),...leafE(sx,sy,a,16+r()*8,7,2))}return o}
function potPlantP(d,kind,seed){const r=rng(seed);const R=d/2;const o=[C(0,0,R*.45),W(.5),C(0,0,R*.38),W(1)];const n=kind==='san'?9:kind==='cac'?0:8;for(let i=0;i<n;i++){const a=i/n*6.28+r()*.4;const c=Math.cos(a),s=Math.sin(a);const L_=R*(.75+r()*.25);if(kind==='san'){o.push(L(0,0,c*L_*.7,s*L_*.7))}else o.push(...leafE(c*R*.36,s*R*.36,a,L_*.85,R*.18,kind==='mon'?2:0,kind==='mon'?1:0))}if(kind==='cac')o.push(C(0,0,R*.22),C(-R*.3,-R*.1,R*.12),C(R*.28,R*.12,R*.12));return o}
/* climbing vine on a wall, resizable (w × h) */
function vineE(w,h,seed){const r=rng(seed);const o=[];const n=Math.max(2,Math.round(w/45));for(let s=0;s<n;s++){let x=-w/2+w*(s+.5)/n+(r()-.5)*10,y=0;const pts=[x,y];const steps=Math.round(h/14);for(let i=0;i<steps;i++){x+=(r()-.5)*18;x=Math.max(-w/2,Math.min(w/2,x));y-=h/steps*(.8+r()*.3);if(-y>h)y=-h;pts.push(x,y)}o.push(W(.8),S(pts,0),W(1));for(let i=2;i<pts.length/2;i++){const px=pts[i*2],py=pts[i*2+1];const sd=i%2?1:-1;o.push(...leafE(px,py,-Math.PI/2+sd*(.9+r()*.6),9+r()*6,4.5,0));if(r()<.25)o.push(W(.5),S([px,py,px+sd*6,py-3,px+sd*7,py-8,px+sd*4,py-9],0),W(1))}}return o}
const vineP=(w)=>{const o=[W(.8),S([-w/2,0,-w/4,-4,0,3,w/4,-3,w/2,0],0),W(1)];for(let i=0;i<Math.round(w/12);i++){const x=-w/2+i*12+6;o.push(...leafE(x,0,(i%2?-1:1)*Math.PI/2.4,7,3,0))}return o};
const personP=()=>[E(0,0,26,12),C(0,-1,9.5),W(.5),S([-22,6,-25,13,-19,17],0),S([22,6,25,13,19,17],0),W(1)];
/* ---------- trees: one outline made of foliage masses, a few branches, shade marks ---------- */
function canopy(cx,cy,rx,ry,n,seed,flat){const r=rng(seed);const K=[];for(let i=0;i<n;i++){if(flat){const u=-.72+1.44*i/Math.max(1,n-1);K.push([cx+u*rx,cy+(r()-.5)*ry*.35-(1-Math.abs(u))*ry*.25,rx*(.24+r()*.08),ry*(.55+r()*.2)]);continue}const a=r()*6.28,d=Math.sqrt(r())*.55;K.push([cx+Math.cos(a)*rx*d,cy+Math.sin(a)*ry*d,rx*(.38+r()*.22),ry*(.38+r()*.22)])}
  K.push([cx,cy,rx*.62,ry*.62]);const pts=[];const N=64;const ph=r()*6;for(let i=0;i<N;i++){const t=i/N*Math.PI*2;const dx=Math.cos(t),dy=Math.sin(t);let best=0;for(const [ex,ey,ax,ay] of K){const ox=(cx-ex)/ax,oy=(cy-ey)/ay,vx=dx/ax,vy=dy/ay;const A_=vx*vx+vy*vy,B_=2*(ox*vx+oy*vy),C_=ox*ox+oy*oy-1;const D_=B_*B_-4*A_*C_;if(D_<0)continue;const tt_=(-B_+Math.sqrt(D_))/(2*A_);if(tt_>best)best=tt_}
    const k=1-.055+.055*Math.abs(Math.sin(t*9+ph));pts.push(cx+dx*best*k,cy+dy*best*k)}return {o:S(pts,1),pts,r}}
function shadeMarks(cv,cx,cy,rx,ry,r,n){const o=[W(.42)];for(let i=0;i<n;i++){const a=.25+r()*1.7,d=.25+r()*.4;const x=cx+Math.cos(a)*rx*d*(r()<.3?-1:1),y=cy+Math.sin(a)*ry*d;const s=rx*(.05+r()*.04);o.push(A(x,y-s*.4,s,20,160))}o.push(W(1));return o}
const treeE=(w,h,seed)=>{const tw=Math.max(9,w*.035);const cy=-h*.62,ry=h*.36,rx=w/2;const c=canopy(0,cy,rx,ry,8,seed);const by=cy+ry*.55;
  const o=[S([-tw*1.9,0,-tw*1.1,-h*.04,-tw*.9,-h*.2,-tw*.75,by],0),S([tw*1.9,0,tw*1.1,-h*.04,tw*.9,-h*.2,tw*.75,by],0),L(-w*.22,0,w*.22,0),c.o,W(.6)];
  const r=c.r;for(let i=0;i<4;i++){const s=i%2?1:-1;const ex=s*rx*(.25+r()*.3),ey=cy-ry*(r()*.3);o.push(S([s*tw*.5,by,s*rx*.12,by-(by-ey)*.45,ex,ey],0))}o.push(W(1),...shadeMarks(0,0,cy,rx,ry,r,Math.round(w/45)));return o};
const treeGE=(w,h,seed)=>{const tw=Math.max(14,w*.03);const cy=-h*.72,ry=h*.2,rx=w/2;const c=canopy(0,cy,rx,ry,11,seed,1);const by=cy+ry*.6,sy=-h*.3;
  const o=[S([-tw*2.2,0,-tw*1.2,-h*.05,-tw,sy],0),S([tw*2.2,0,tw*1.2,-h*.05,tw,sy],0),L(-w*.2,0,w*.2,0),c.o,S([-tw,sy,-rx*.25,(sy+by)/2,-rx*.55,by],0),S([tw,sy,rx*.2,(sy+by)/2,rx*.5,by],0),S([-tw*.2,sy,-rx*.05,(sy+by)/2,rx*.05,by],0),W(.55),S([-rx*.25,(sy+by)/2-8,-rx*.35,by+4],0),S([rx*.2,(sy+by)/2-6,rx*.3,by+6],0),W(1),...shadeMarks(0,0,cy,rx,ry,c.r,Math.round(w/50))];return o};
const treeCE=(w,h,seed)=>{const r=rng(seed);const pts=[];const N=26;for(let i=0;i<=N;i++){const u=i/N;const y=-h*.08-(h*.92)*u;const wd=w/2*Math.sin(Math.PI*Math.pow(u,.8))*(1+(r()-.5)*.12);pts.push([wd,y])}const R_=pts.flatMap(p=>p),L_=pts.slice().reverse().flatMap(p=>[-p[0]*(.95+r()*.1),p[1]]);
  const o=[L(-6,0,-5,-h*.1),L(6,0,5,-h*.1),L(-w*.25,0,w*.25,0),S([...R_,...L_],1),W(.42)];for(let i=0;i<Math.round(h/40);i++){const u=.1+r()*.75;const y=-h*.08-h*.92*u;const wd=w/2*Math.sin(Math.PI*Math.pow(u,.8))*.7;const x=(r()-.3)*wd;o.push(L(x,y,x+(r()-.5)*4,y+h*.05))}o.push(W(1));return o};
const palmE=(w,h)=>{const o=[];const top=[14,-h*.84];o.push(S([-11,0,-7,-h*.3,2,-h*.62,top[0]-6,top[1]],0),S([11,0,12,-h*.3,18,-h*.62,top[0]+6,top[1]],0),W(.45));for(let i=1;i<16;i++){const u=i/16;const y=-h*.84*u;const x=-9+u*(top[0]-4)+Math.sin(u*2.4)*4;o.push(A(x+9,y+3,10,200,340))}o.push(W(1));
  const F=[[-170,1],[-145,.9],[-120,.85],[-95,.7],[-70,.75],[-45,.9],[-15,1],[-160,.6],[-30,.6]];F.forEach(([deg,f])=>{const a=deg*Math.PI/180;const Lf=w*.55*f;const dx=Math.cos(a),dy=Math.sin(a);const p1=[top[0]+dx*Lf*.45,top[1]+dy*Lf*.45-Lf*.12],p2=[top[0]+dx*Lf,top[1]+dy*Lf*.2+Lf*.38];o.push(S([top[0],top[1],p1[0],p1[1],p2[0],p2[1]],0),W(.42));
    for(let k=2;k<8;k++){const u=k/8;const bx_=(1-u)*(1-u)*top[0]+2*(1-u)*u*p1[0]+u*u*p2[0],by_=(1-u)*(1-u)*top[1]+2*(1-u)*u*p1[1]+u*u*p2[1];const ll=Lf*.2*(1-u*.6);o.push(L(bx_,by_,bx_+dx*ll*.4-ll*.15,by_+ll),L(bx_,by_,bx_+dx*ll*.4+ll*.15,by_+ll*.9))}o.push(W(1))});o.push(C(top[0],top[1]+4,5),L(-w*.12,0,w*.12,0));return o};
const treeCP=(d,seed)=>{const r=rng(seed);const pts=[];const n=22;for(let i=0;i<n;i++){const a=i/n*6.28;const k=i%2?.72:1;pts.push(Math.cos(a)*d/2*k*(1+(r()-.5)*.1),Math.sin(a)*d/2*k*(1+(r()-.5)*.1))}return [P(pts,1),W(.5),C(0,0,d*.12),W(1)]};
const treeGP=(d,seed)=>{const r=d/2;const c=canopy(0,0,r,r*.92,10,seed);const o=[c.o,W(.5),C(0,0,Math.max(10,r*.05))];for(let i=0;i<5;i++){const a=i/5*6.28+.4;o.push(S([Math.cos(a)*r*.05,Math.sin(a)*r*.05,Math.cos(a+.25)*r*.35,Math.sin(a+.25)*r*.35,Math.cos(a)*r*.7,Math.sin(a)*r*.7],0))}o.push(W(1));return o};

/* ---------- library ---------- */
/* each: n [en,es], c category, sp spaces, w,h default plan size (cm), p(w,h) plan prims, e(w,h) elevation prims (optional, y up is negative), rs 'w'|'wh' resizable */
const CAT=[['mob',['Furniture','Mobiliario']],['dor',['Bedroom','Dormitorio']],['coc',['Kitchen','Cocina']],['ban',['Bathroom','Baño']],['lav',['Laundry & equipment','Lavandería y equipos']],['ext',['Outdoor & planting','Exterior y vegetación']],['per',['People & cars','Personas y autos']],['abe',['Doors & windows','Puertas y ventanas']],['esc',['Stairs','Escaleras']],['not',['North','Norte']],['tec',['Roofs','Techos']],['ilu',['Lighting','Iluminación']]];
const SPC=[['sala',['Living room','Sala']],['com',['Dining','Comedor']],['coc',['Kitchen','Cocina']],['dor',['Bedroom','Dormitorio']],['ban',['Bathroom','Baño']],['lav',['Laundry','Lavandería']],['ofi',['Office','Oficina']],['ext',['Outdoors','Exterior']]];
const SYM={
 sofa3:{n:['3-seat sofa','Sofá 3 plazas'],c:'mob',sp:['sala'],w:210,h:90,p:w=>sofaP(w,3),e:w=>sofaE(w)},
 sofa2:{n:['2-seat sofa','Sofá 2 plazas'],c:'mob',sp:['sala'],w:160,h:90,p:w=>sofaP(w,2),e:w=>sofaE(w)},
 sofaL:{n:['Corner sofa','Sofá en L'],c:'mob',sp:['sala'],w:260,h:200,p:()=>[P([-130,-100,130,-100,130,-10,-35,-10,-35,100,-130,100],1),P([-110,-80,110,-80,110,-10],0),P([-110,-80,-110,100],0),L(-35,-10,-35,-30),L(-110,-30,110,-30),W(.6),L(-110,-30,-35,-30),L(35,-80,35,-30),L(-35,-80,-35,-30),L(-110,35,-35,35),W(1)],e:()=>sofaE(260)},
 arm:{n:['Armchair','Sillón'],c:'mob',sp:['sala','dor','ofi'],w:90,h:90,p:w=>sofaP(w,1),e:w=>sofaE(w)},
 coffee:{n:['Coffee table','Mesa de centro'],c:'mob',sp:['sala'],w:110,h:60,p:()=>[RR(-55,-30,110,60,4)],e:()=>[R(-55,-42,110,5),L(-50,-37,-50,0),L(50,-37,50,0),L(-44,-37,-44,-6)]},
 side:{n:['Side table','Mesa auxiliar'],c:'mob',sp:['sala','dor'],w:50,h:50,p:()=>[C(0,0,25),W(.5),C(0,0,8),W(1)],e:()=>[R(-25,-55,50,4),L(0,-51,0,-4),L(-18,0,18,0)]},
 tv:{n:['TV unit','Mueble de TV'],c:'mob',sp:['sala','dor'],w:180,h:45,p:()=>[R(-90,-22.5,180,45),R(-60,-18,120,5)],e:()=>[R(-90,-50,180,50),L(-30,-50,-30,0),L(30,-50,30,0),R(-70,-142,140,80),L(0,-62,0,-50)]},
 shelf:{n:['Bookshelf','Librero'],c:'mob',sp:['sala','ofi','dor'],w:100,h:35,p:()=>[R(-50,-17.5,100,35),W(.5),L(-50,-17.5,50,17.5),W(1)],e:()=>{const o=[R(-50,-200,100,200)];for(let y=-160;y<0;y+=40)o.push(L(-50,y,50,y));o.push(W(.5));[-44,-40,-35,-30,-26,8,12,17,22].forEach(x=>o.push(L(x,-40,x,-66)));[-40,-36,-31,20,24,28].forEach(x=>o.push(L(x,-120,x,-146)));o.push(W(1));return o}},
 shelfE:{n:['Shelving (stretch)','Estantes (estíralos)'],c:'mob',sp:['sala','ofi','dor','coc','lav'],w:120,h:35,eh:200,rs:'wh',p:(w,h)=>[R(-w/2,-17.5,w,35),W(.5),L(-w/2,-17.5,w/2,17.5),W(1)],e:(w,h)=>{const o=[R(-w/2,-h,w,h)];const m=Math.max(1,Math.ceil(w/90));for(let i=1;i<m;i++){const X=-w/2+w*i/m;o.push(L(X,-h,X,0))}const n=Math.max(1,Math.round((h-10)/35));for(let i=1;i<n;i++){const Y=-10-(h-10)*i/n;o.push(L(-w/2,Y,w/2,Y))}o.push(L(-w/2,-10,w/2,-10));return o}},
 plant:{n:['Potted plant','Planta en maceta'],c:'mob',sp:['sala','com','ofi','ext'],w:50,h:50,p:()=>[C(0,0,20),...treeP(56,4).slice(0,1)],e:()=>[P([-18,0,-22,-40,22,-40,18,0],1),S([0,-40,-10,-70,-26,-96],0),S([0,-40,4,-80,0,-120],0),S([0,-40,12,-72,28,-90],0),S([0,-40,-16,-58,-32,-62],0),S([0,-40,16,-56,34,-58],0)]},
 table:{n:['Table','Mesa sola'],c:'mob',sp:['com','coc','ofi','ext'],w:180,h:90,rs:'wh',p:(w,h)=>[R(-w/2,-h/2,w,h)],e:w=>tableE(w)},
 tableR:{n:['Round table','Mesa redonda sola'],c:'mob',sp:['com','coc','ext'],w:110,h:110,rs:'w',p:w=>[C(0,0,w/2)],e:w=>[R(-w/2,-75,w,4),L(0,-71,0,-6),L(-w*.27,0,w*.27,0),L(-w*.18,-6,w*.18,-6)]},
 dining6:{n:['Dining set (stretch to add chairs)','Comedor 6 (estíralo: más sillas)'],c:'mob',sp:['com'],w:180,h:90,rs:'wh',p:(w,h)=>diningP(w,h),e:w=>tableE(w)},
 dining4:{n:['Dining set, 4','Comedor 4 personas'],c:'mob',sp:['com','coc'],w:120,h:80,rs:'wh',p:(w,h)=>diningP(w,h),e:w=>tableE(w)},
 round4:{n:['Round dining set (stretch)','Comedor redondo (estíralo)'],c:'mob',sp:['com','coc'],w:110,h:110,rs:'w',p:w=>roundP(w),e:w=>[R(-w/2,-75,w,4),L(0,-71,0,-6),L(-w*.27,0,w*.27,0),L(-w*.18,-6,w*.18,-6)]},
 chair:{n:['Chair','Silla'],c:'mob',sp:['com','ofi','coc'],w:48,h:52,p:()=>chairP(),e:()=>[L(-20,0,-20,-45),L(20,0,20,-45),R(-22,-48,44,4),L(-20,-48,-20,-92),L(20,-48,20,-92),R(-20,-92,40,14)]},
 stool:{n:['Bar stool','Banco alto'],c:'mob',sp:['coc'],w:40,h:40,p:()=>[C(0,0,18),W(.5),C(0,0,13),W(1)],e:()=>[R(-20,-75,40,5),L(-16,-70,-20,0),L(16,-70,20,0),L(-18,-28,18,-28)]},
 desk:{n:['Desk','Escritorio'],c:'mob',sp:['ofi','dor'],w:140,h:70,rs:'w',p:w=>[R(-w/2,-35,w,70),L(w/2-45,-35,w/2-45,35)],e:w=>[R(-w/2,-75,w,4),R(-w/2,-71,3,71),R(w/2-43,-71,43,71),L(w/2-43,-48,w/2,-48),L(w/2-43,-24,w/2,-24)]},
 ochair:{n:['Office chair','Silla de oficina'],c:'mob',sp:['ofi'],w:60,h:60,p:()=>[C(0,0,24),A(0,0,30,200,340),L(-27,-12,-29,10),L(27,-12,29,10)],e:()=>[RR(-24,-50,48,8,3),RR(-20,-96,40,38,6),L(0,-58,0,-50),L(0,-42,0,-10),L(-28,-6,28,-6),C(-26,-3,3),C(26,-3,3),C(0,-3,3)]},
 bedK:{n:['King bed','Cama king'],c:'dor',sp:['dor'],w:193,h:203,p:(w,h)=>bedP(w,h),e:(w,h)=>bedE(193,203)},
 bedQ:{n:['Queen bed','Cama queen'],c:'dor',sp:['dor'],w:152,h:203,p:(w,h)=>bedP(w,h),e:()=>bedE(152,203)},
 bedD:{n:['Double bed','Cama matrimonial'],c:'dor',sp:['dor'],w:137,h:190,p:(w,h)=>bedP(w,h),e:()=>bedE(137,190)},
 bedS:{n:['Single bed','Cama individual'],c:'dor',sp:['dor'],w:90,h:190,p:(w,h)=>bedP(w,h),e:()=>bedE(90,190)},
 crib:{n:['Crib','Cuna'],c:'dor',sp:['dor'],w:70,h:130,p:()=>{const o=[R(-35,-65,70,130),R(-30,-60,60,120),W(.5)];for(let y=-50;y<60;y+=12)o.push(L(-35,y,-30,y),L(30,y,35,y));o.push(W(1));return o},e:()=>{const o=[L(-65,0,-65,-95),L(65,0,65,-95),L(-65,-95,65,-95),L(-65,-40,65,-40),W(.6)];for(let x=-57;x<60;x+=8)o.push(L(x,-40,x,-95));o.push(W(1));return o}},
 night:{n:['Nightstand','Mesita de noche'],c:'dor',sp:['dor'],w:50,h:40,p:()=>[R(-25,-20,50,40),W(.6),C(0,0,11),C(0,0,3),W(1)],e:()=>[R(-25,-55,50,55),L(-25,-38,25,-38),D(0,-46,1.6),L(-6,-55,-6,-60),P([-14,-60,14,-60,9,-80,-9,-80],1)]},
 closet:{n:['Closet','Clóset'],c:'dor',sp:['dor'],w:180,h:60,rs:'w',p:w=>{const o=[R(-w/2,-30,w,60),W(.6),L(-w/2+5,-2,w/2-5,-2)];for(let x=-w/2+15;x<w/2-10;x+=14)o.push(L(x-6,-10,x+6,6));o.push(W(1),L(-w/2,22,4,22),L(-4,26,w/2,26));return o},e:(w,h)=>{const o=[R(-w/2,-240,w,240)];const n=Math.max(2,Math.round(w/60));for(let i=1;i<n;i++){const x=-w/2+w*i/n;o.push(L(x,-240,x,0))}o.push(W(.6));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n+(i%2?-w/n*.35:w/n*.35);o.push(L(x,-130,x,-100))}o.push(L(-w/2,-8,w/2,-8),W(1));return o}},
 dresser:{n:['Dresser','Cómoda'],c:'dor',sp:['dor'],w:120,h:50,p:()=>[R(-60,-25,120,50)],e:()=>[R(-60,-85,120,80),L(-60,-58,60,-58),L(-60,-31,60,-31),L(-56,-5,-56,0),L(56,-5,56,0),D(-25,-71,1.6),D(25,-71,1.6),D(-25,-44,1.6),D(25,-44,1.6),D(-25,-18,1.6),D(25,-18,1.6)]},
 fridge:{n:['Refrigerator','Refrigeradora'],c:'coc',sp:['coc'],w:90,h:75,p:()=>[R(-45,-37.5,90,75),L(-45,30,45,30),L(0,30,0,37.5),W(.5),L(-45,-37.5,45,30),W(1)],e:()=>[RR(-45,-182,90,178,4),L(0,-182,0,-70),L(-45,-70,45,-70),L(-5,-170,-5,-120),L(5,-170,5,-120),L(-20,-62,20,-62),L(-40,-4,-40,0),L(40,-4,40,0)]},
 range:{n:['Stove / range','Cocina (estufa)'],c:'coc',sp:['coc'],w:76,h:65,p:()=>[R(-38,-32.5,76,65),C(-18,-14,10),C(18,-14,10),C(-18,14,10),C(18,14,10),W(.5),C(-18,-14,4),C(18,-14,4),C(-18,14,4),C(18,14,4),W(1)],e:()=>[R(-38,-92,76,92),L(-38,-80,38,-80),C(-24,-86,2.5),C(-8,-86,2.5),C(8,-86,2.5),C(24,-86,2.5),R(-30,-72,60,44),L(-26,-76,26,-76),L(-38,-12,38,-12)]},
 hood:{n:['Range hood','Campana'],c:'coc',sp:['coc'],w:76,h:50,p:()=>[W(.6),R(-38,-25,76,50),L(-38,-25,38,25),L(38,-25,-38,25),W(1)],e:()=>[P([-38,-160,38,-160,14,-185,-14,-185],1),R(-14,-240,28,55),L(-38,-160,38,-160)]},
 sink1:{n:['Kitchen sink','Fregadero'],c:'coc',sp:['coc','lav'],w:60,h:50,p:()=>[R(-30,-25,60,50),RR(-23,-16,46,34,6),D(0,4,2.2),C(0,-21,2.5),L(0,-21,0,-12)],e:()=>[L(-30,-90,30,-90),P([-22,-90,-20,-70,20,-70,22,-90],0),P([0,-90,0,-108,10,-108,10,-102],0)]},
 sink2:{n:['Double sink','Fregadero doble'],c:'coc',sp:['coc'],w:90,h:50,p:()=>[R(-45,-25,90,50),RR(-40,-16,38,34,6),RR(2,-16,38,34,6),D(-21,4,2),D(21,4,2),C(0,-21,2.5),L(0,-21,0,-12)],e:()=>[L(-45,-90,45,-90),P([-40,-90,-38,-70,-2,-70,-1,-90],0),P([1,-90,2,-70,38,-70,40,-90],0),P([0,-90,0,-108,10,-108,10,-102],0)]},
 dw:{n:['Dishwasher','Lavavajillas'],c:'coc',sp:['coc'],w:60,h:60,p:()=>[R(-30,-30,60,60),W(.5),R(-24,-24,48,48),W(1)],e:()=>[R(-30,-85,60,85),L(-30,-75,30,-75),L(-18,-70,18,-70),L(-30,-10,30,-10)]},
 cab:{n:['Kitchen cabinets','Muebles de cocina'],c:'coc',sp:['coc'],w:180,h:60,rs:'w',p:w=>{const o=[R(-w/2,-30,w,60),L(-w/2,24,w/2,24),W(.5)];const n=Math.max(1,Math.round(w/60));for(let i=1;i<n;i++){const x=-w/2+w*i/n;o.push(L(x,-30,x,24))}o.push(W(.5),L(-w/2,-30,w/2,24),W(1));return o},e:w=>{const o=[R(-w/2,-90,w,80),R(-w/2,-94,w,4),L(-w/2,-10,w/2,-10),L(-w/2+5,-10,-w/2+5,0),L(w/2-5,-10,w/2-5,0),R(-w/2,-220,w,70)];const n=Math.max(1,Math.round(w/60));for(let i=1;i<n;i++){const x=-w/2+w*i/n;o.push(L(x,-90,x,-10),L(x,-220,x,-150))}o.push(W(.6));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;o.push(L(x-6,-80,x+6,-80),L(x-6,-158,x+6,-158))}o.push(W(1));return o}},
 island:{n:['Kitchen island','Isla de cocina'],c:'coc',sp:['coc'],w:240,h:150,p:()=>{const o=[R(-120,-50,240,100),L(-120,25,120,25)];[-70,0,70].forEach(x=>o.push(C(x,70,18)));return o},e:()=>[R(-120,-94,240,4),R(-110,-90,220,80),L(-110,-10,110,-10),R(-100,-75,40,5),L(-96,-70,-100,0),L(-64,-70,-60,0),R(60,-75,40,5),L(64,-70,60,0),L(96,-70,100,0)]},
 micro:{n:['Microwave','Microondas'],c:'coc',sp:['coc'],w:50,h:38,p:()=>[R(-25,-19,50,38),W(.5),L(-25,-19,25,19),W(1)],e:()=>[R(-25,-30,50,30),R(-21,-26,32,22),L(16,-26,16,-4),D(20,-20,1.4),D(20,-14,1.4)]},
 wc:{n:['Toilet','Inodoro'],c:'ban',sp:['ban'],w:40,h:70,p:()=>[RR(-20,-35,40,18,3),E(0,9,18,25),W(.6),E(0,11,12,17),W(1)],e:()=>[RR(-20,-78,40,34,3),S([-19,-42,-17,-30,-10,-14,-8,0,8,0,10,-14,17,-30,19,-42],0),L(-20,-43,20,-43),D(0,-72,1.6)]},
 wcw:{n:['Wall-hung toilet','Inodoro de pared'],c:'ban',sp:['ban'],w:36,h:55,p:()=>[R(-20,-27.5,40,6),E(0,4,17,23),W(.6),E(0,6,11,15),W(1)],e:()=>[S([-18,-40,-16,-30,-8,-24,8,-24,16,-30,18,-40],0),L(-19,-41,19,-41),W(.6),R(-12,-116,24,16),L(-6,-108,6,-108),W(1)]},
 bidet:{n:['Bidet','Bidé'],c:'ban',sp:['ban'],w:36,h:55,p:()=>[E(0,2,17,26),W(.6),E(0,4,11,17),W(1),C(0,-17,2.5)],e:()=>[S([-18,-40,-16,-26,-9,-12,-8,0,8,0,9,-12,16,-26,18,-40],0),L(-19,-41,19,-41),C(0,-44,2)]},
 urinal:{n:['Urinal','Orinal'],c:'ban',sp:['ban'],w:36,h:32,p:()=>[L(-18,-16,18,-16),S([-18,-16,-17,0,-10,13,0,16,10,13,17,0,18,-16],0),W(.6),D(0,2,2),W(1)],e:()=>[S([-16,-118,-18,-95,-16,-70,-8,-55,8,-55,16,-70,18,-95,16,-118],0),L(-16,-118,16,-118),L(0,-118,0,-130)]},
 basin:{n:['Washbasin','Lavamanos'],c:'ban',sp:['ban'],w:55,h:45,p:()=>[RR(-27.5,-22.5,55,45,10),E(0,3,20,14),D(0,4,1.8),C(0,-16,2.5),L(0,-16,0,-9)],e:()=>[R(-27.5,-86,55,6),S([-25,-80,-21,-68,-10,-64,10,-64,21,-68,25,-80],0),P([0,-86,0,-97,9,-97,9,-93],0),L(0,-64,0,-48),R(-25,-190,50,70)]},
 vanity:{n:['Vanity with basin','Mueble de lavamanos'],c:'ban',sp:['ban'],w:100,h:50,rs:'w',p:w=>[R(-w/2,-25,w,50),E(0,4,22,15),D(0,5,1.8),C(0,-18,2.5),L(0,-18,0,-11)],e:w=>[R(-w/2,-88,w,4),R(-w/2,-84,w,42),L(0,-84,0,-42),D(-6,-62,1.6),D(6,-62,1.6),P([0,-88,0,-99,9,-99,9,-95],0),R(-w/2+10,-195,w-20,80)]},
 shower:{n:['Shower','Ducha'],c:'ban',sp:['ban'],w:90,h:90,rs:'wh',p:(w,h)=>[R(-w/2,-h/2,w,h),W(.5),L(-w/2,-h/2,w/2,h/2),L(w/2,-h/2,-w/2,h/2),W(1),C(0,0,4),D(0,0,1.5)],e:(w,h)=>[R(-w/2,-205,w,205),L(-w/2,-6,w/2,-6),L(w/2-6,-205,w/2-6,-212),P([w/2-6,-208,w/2-30,-208,w/2-32,-198],0),P([w/2-40,-198,w/2-24,-198,w/2-27,-193,w/2-37,-193],1),W(.5),L(-w/2+8,-190,-w/2+30,-150),L(-w/2+8,-170,-w/2+20,-148),W(1)]},
 tub:{n:['Bathtub','Tina'],c:'ban',sp:['ban'],w:170,h:75,p:()=>[R(-85,-37.5,170,75),RR(-78,-30,156,60,26),C(-64,0,3),C(-80,-12,2),C(-80,12,2)],e:()=>[R(-85,-56,170,56),L(-85,-50,85,-50),P([-70,-56,-70,-66,-60,-66],0)]},
 washer:{n:['Washing machine','Lavadora'],c:'lav',sp:['lav'],w:60,h:65,p:()=>[R(-30,-32.5,60,65),L(-30,-22,30,-22),W(.6),C(0,8,22),W(1)],e:()=>[RR(-30,-86,60,86,3),L(-30,-72,30,-72),C(18,-79,3),R(-24,-82,14,6),C(0,-38,21),W(.6),C(0,-38,15),W(1)]},
 dryer:{n:['Dryer','Secadora'],c:'lav',sp:['lav'],w:60,h:65,p:()=>[R(-30,-32.5,60,65),L(-30,-22,30,-22),W(.6),C(0,8,22),D(-8,8,1.5),D(8,8,1.5),D(0,0,1.5),D(0,16,1.5),W(1)],e:()=>[RR(-30,-86,60,86,3),L(-30,-72,30,-72),C(18,-79,3),C(6,-79,3),C(0,-38,21),W(.6),D(-6,-38,1.4),D(6,-38,1.4),D(0,-44,1.4),D(0,-32,1.4),W(1)]},
 pila:{n:['Laundry sink','Pila'],c:'lav',sp:['lav'],w:60,h:55,p:()=>{const o=[R(-30,-27.5,60,55),RR(-26,-23,26,46,4),D(-13,10,1.8),W(.6)];for(let y=-20;y<22;y+=5)o.push(L(4,y,26,y));o.push(W(1));return o},e:()=>[R(-30,-92,60,24),R(-24,-68,48,68),L(-30,-86,30,-86),P([0,-92,0,-102,8,-102],0)]},
 heater:{n:['Water heater','Calentador de agua'],c:'lav',sp:['lav','ban'],w:50,h:50,p:()=>[C(0,0,25),W(.6),C(0,0,6),W(1)],e:()=>[E(0,-150,25,5),L(-25,-150,-25,-30),L(25,-150,25,-30),E(0,-30,25,5),L(-12,-155,-12,-168),L(12,-155,12,-168),L(-20,-30,-20,-22),L(20,-30,20,-22)]},
 split:{n:['Mini-split (indoor)','Aire acondicionado'],c:'lav',sp:['dor','sala','ofi'],w:80,h:25,p:()=>[W(.6),R(-40,-12.5,80,25),L(-40,-12.5,40,12.5),W(1)],e:()=>[RR(-40,-252,80,28,8),L(-34,-230,34,-230),W(.5),L(-30,-235,30,-235),W(1)]},
 cond:{n:['AC condenser','Condensadora'],c:'lav',sp:['ext','lav'],w:80,h:35,p:()=>[R(-40,-17.5,80,35),C(8,0,14),L(-6,-6,22,6)],e:()=>[R(-40,-58,80,52),C(-6,-32,20),W(.5),C(-6,-32,13),C(-6,-32,6),W(1),R(22,-50,14,36),L(-34,-6,-34,0),L(34,-6,34,0)]},
 treeL:{n:['Large tree','Árbol grande'],c:'ext',sp:['ext'],w:600,h:600,p:()=>treeP(600,11),e:()=>treeE(600,800,11)},
 treeM:{n:['Medium tree','Árbol mediano'],c:'ext',sp:['ext'],w:400,h:400,p:()=>treeP(400,23),e:()=>treeE(400,550,23)},
 treeS:{n:['Small tree','Árbol pequeño'],c:'ext',sp:['ext'],w:250,h:250,p:()=>treeP(250,5),e:()=>treeE(250,380,5)},
 palm:{n:['Palm','Palmera'],c:'ext',sp:['ext'],w:320,h:320,p:()=>palmP(320),e:()=>palmE(380,750)},
 treeG:{n:['Guanacaste (wide tree)','Guanacaste (árbol ancho)'],c:'ext',sp:['ext'],w:1200,h:1200,p:()=>treeGP(1200,31),e:()=>treeGE(1400,1000,31)},
 treeC:{n:['Columnar tree (cypress)','Árbol columnar (ciprés)'],c:'ext',sp:['ext'],w:160,h:160,p:()=>treeCP(160,8),e:()=>treeCE(180,900,8)},
 shrub:{n:['Shrub','Arbusto'],c:'ext',sp:['ext','sala'],w:120,h:120,p:()=>shrubP(120,9),e:()=>shrubE(130,100,9)},
 bench:{n:['Outdoor bench','Banca exterior'],c:'ext',sp:['ext'],w:150,h:45,p:()=>{const o=[R(-75,-22.5,150,45),W(.5)];for(let y=-12;y<20;y+=11)o.push(L(-75,y,75,y));o.push(W(1));return o},e:()=>[R(-75,-45,150,6),L(-65,-39,-65,0),L(65,-39,65,0),L(-75,-75,75,-75),L(-75,-65,75,-65),L(-68,-45,-68,-75),L(68,-45,68,-75)]},
 umb:{n:['Patio table + umbrella','Mesa con sombrilla'],c:'ext',sp:['ext'],w:260,h:260,p:()=>{const o=[W(.5),C(0,0,130)];for(let i=0;i<8;i++){const a=i/8*6.28;o.push(L(0,0,Math.cos(a)*130,Math.sin(a)*130))}o.push(W(1),C(0,0,45));for(let i=0;i<4;i++)o.push(...tr(chairP(),Math.cos(i*Math.PI/2)*72,Math.sin(i*Math.PI/2)*72,i*90+90));return o},e:()=>[R(-45,-74,90,4),L(0,-70,0,-4),L(-25,0,25,0),L(0,-74,0,-230),S([-130,-200,-60,-232,0,-245,60,-232,130,-200],0),L(-130,-200,130,-200)]},
 personP:{n:['Person','Persona'],c:'per',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:60,h:30,p:()=>personP(),e:()=>manE()},
 personW:{n:['Woman','Mujer'],c:'per',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:56,h:28,p:()=>personP(),e:()=>womanE()},
 personK:{n:['Person walking','Persona caminando'],c:'per',sp:['sala','com','ofi','ext'],w:60,h:30,p:()=>[...personP(),W(.5),L(-6,12,-10,28),L(6,-12,10,-28),W(1)],e:()=>walkE()},
 personS:{n:['Person sitting','Persona sentada'],c:'per',sp:['sala','com','ofi'],w:60,h:60,p:()=>[...personP(),L(-14,8,-12,34),L(14,8,12,34)],e:()=>sitE()},
 child:{n:['Child','Niño'],c:'per',sp:['sala','ext','dor'],w:40,h:22,p:()=>[E(0,0,18,9),C(0,0,7.5)],e:()=>scl(manE(),.66)},
 car:{n:['Car','Auto'],c:'per',sp:['ext'],w:180,h:450,p:()=>[RR(-90,-225,180,450,32),P([-74,-110,74,-110,64,-60,-64,-60],1),RR(-68,-60,136,170,14),P([-66,110,66,110,72,150,-72,150],1),L(-90,-95,-104,-88),L(90,-95,104,-88)],e:()=>[S([-225,-30,-226,-66,-205,-80,-130,-86,-86,-140,58,-146,118,-92,210,-82,226,-62,225,-30],0),C(-150,-33,32),C(150,-33,32),W(.6),C(-150,-33,14),C(150,-33,14),W(1),L(-118,-30,118,-30),L(-225,-30,-182,-30),L(182,-30,225,-30),P([-112,-88,-80,-132,-10,-136,-10,-88],1),P([2,-88,2,-136,52,-138,98,-90],1)]},
 bike:{n:['Bicycle','Bicicleta'],c:'per',sp:['ext'],w:60,h:175,p:()=>[L(0,-85,0,85),L(-28,-70,28,-70),W(.6),L(-4,-88,4,-88),L(-4,85,4,85),W(1)],e:()=>[C(-55,-34,33),C(55,-34,33),P([-55,-34,-12,-34,24,-70,-20,-70,-12,-34],0),L(24,-70,55,-34),L(24,-70,20,-86),L(12,-86,30,-86),L(-20,-70,-24,-80),L(-32,-80,-14,-80)]},
 door:{n:['Swing door','Puerta abatible'],c:'abe',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:90,h:15,rs:'w',eh:210,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w,5)],p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),L(-w/2,0,-w/2,-w),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(.6),DS(1),A(-w/2,0,w,-90,0),DS(0),W(1)],e:(w,h)=>[R(-w/2,-h,w,h),W(.6),R(-w/2+5,-h+5,w-10,h-5),W(1),L(w/2-14,-100,w/2-6,-100),D(w/2-8,-100,1.5)]},
 pivot:{n:['Pivot door','Puerta pivotante'],c:'abe',sp:['sala','com','ofi','ext'],w:120,h:15,rs:'w',eh:240,pv:.22,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w,5),D(-w/2+w*.22,h/2,1.6)],p:(w,h=15)=>{const v=w*.22,px=-w/2+v,c=h/2;return[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(px-2.5,c-(w-v),5,w),W(.6),DS(1),A(px,c,w-v,-90,0),A(px,c,v,90,180),DS(0),W(1),D(px,c,2.2)]},e:(w,h)=>{const px=-w/2+w*.22;return[R(-w/2,-h,w,h),W(.6),R(-w/2+5,-h+5,w-10,h-5),DS(1),L(px,-h+5,px,0),DS(0),W(1),D(px,-h+7,1.8),D(px,-3,1.8),W(1.4),L(w/2-16,-160,w/2-16,-60),W(1)]}},
 door2:{n:['Double door','Puerta doble'],c:'abe',sp:['sala','com','ext'],w:160,h:15,rs:'w',eh:210,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w/2,5),R(0,h/2-2.5,w/2,5)],p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),L(-w/2,0,-w/2,-w/2),L(w/2,0,w/2,-w/2),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(.6),DS(1),A(-w/2,0,w/2,-90,0),A(w/2,0,w/2,180,270),DS(0),W(1)],e:(w,h)=>[R(-w/2,-h,w,h),L(0,-h,0,0),W(.6),R(-w/2+5,-h+5,w/2-7,h-5),R(2,-h+5,w/2-7,h-5),W(1),L(-6,-110,-6,-90),L(6,-110,6,-90)]},
 pocket:{n:['Pocket door','Puerta pocket (empotrada)'],c:'abe',sp:['sala','com','dor','ban','lav','ofi'],w:80,h:15,rs:'w',eh:210,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w,5)],p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(.6),DS(1),R(-w/2-w,h/2-2.5,w,5),DS(0),W(1),R(-w/2-w*.82,h/2-1.6,w*.9,3.2),L(-w/2+w*.08,h/2-4,-w/2+w*.08,h/2+4)],e:(w,h)=>[R(-w/2,-h,w,h),W(.6),R(-w/2+4,-h+4,w-8,h-4),W(1),L(w/2-10,-110,w/2-10,-90)]},
 slide:{n:['Sliding door','Puerta corrediza'],c:'abe',sp:['sala','com','ext','dor'],w:180,h:15,rs:'w',eh:210,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w/2,5),R(0,h/2-2.5,w/2,5)],p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),R(-w/2,h*.2,w/2+6,3),R(-6,h*.6,w/2+6,3),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(.6),P([w/4-14,-6,w/4+14,-6,w/4+8,-10],0),W(1)],e:(w,h)=>[R(-w/2,-h,w,h),L(0,-h,0,0),W(.6),R(-w/2+5,-h+5,w/2-7,h-10),R(2,-h+5,w/2-7,h-10),W(1),L(-12,-110,-12,-90),L(12,-110,12,-90)]},
 win:{n:['Window','Ventana'],c:'abe',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:120,h:15,rs:'w',eh:120,sill:90,p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),L(-w/2,h/3,w/2,h/3),L(-w/2,h*2/3,w/2,h*2/3),W(.6),L(-w/2-5,h+2,w/2+5,h+2),W(1)],e:(w,h)=>{const b=-90;return [R(-w/2,b-h,w,h),W(.6),R(-w/2+5,b-h+5,w-10,h-10),L(0,b-h+5,0,b-5),W(1),L(-w/2-6,b,w/2+6,b),L(-w/2-6,b+3,w/2+6,b+3)]}},
 winH:{n:['High window','Ventana alta'],c:'abe',sp:['ban','lav','coc'],w:80,h:15,rs:'w',eh:40,sill:170,p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.6),L(-w/2,h/3,w/2,h/3),L(-w/2,h*2/3,w/2,h*2/3),W(1)],e:(w,h)=>{const b=-170;return [R(-w/2,b-h,w,h),W(.6),R(-w/2+4,b-h+4,w-8,h-8),W(1),L(-w/2-4,b,w/2+4,b)]}},
 /* lights: lt = {z height of the light (cm), r reach (cm), k kind: d down, p pendant, w wall, l line, s spots, f lamp, u up, b bollard, o pole} */
 dl:{n:['Recessed downlight','Empotrada de techo'],c:'ilu',sp:['sala','com','coc','dor','ban','lav','ofi'],w:12,h:12,lt:{z:260,r:170,k:'d'},p:()=>[C(0,0,6),W(.5),C(0,0,3.4),L(-10,0,-7.5,0),L(7.5,0,10,0),L(0,-10,0,-7.5),L(0,7.5,0,10),W(1)],e:()=>[L(-9,-260,9,-260),P([-5,-260,-4,-255,4,-255,5,-260],0)]},
 spotA:{n:['Adjustable spot','Spot dirigible'],c:'ilu',sp:['sala','com','coc','ofi','ext'],w:14,h:14,lt:{z:255,r:200,k:'d',b:40},p:()=>[C(0,0,7),W(.5),C(1.5,1.5,3.4),L(0,0,5,5),W(1)],e:()=>[L(-8,-260,8,-260),L(0,-260,0,-255),P([-3,-255,7,-248,4,-242,-6,-249],1)]},
 pend:{n:['Pendant','Colgante'],c:'ilu',sp:['sala','com','coc','dor'],w:45,h:45,lt:{z:170,r:220,k:'p'},p:()=>[C(0,0,22),W(.5),C(0,0,5),L(-26,0,-23,0),L(23,0,26,0),W(1)],e:()=>[L(-6,-270,6,-270),L(0,-270,0,-200),P([-7,-200,7,-200,22,-170,-22,-170],1),W(.5),A(0,-170,6,0,180),W(1)]},
 sconce:{n:['Wall light','Aplique de pared'],c:'ilu',sp:['sala','dor','ban','ofi','ext'],w:30,h:12,lt:{z:185,r:160,k:'w'},p:()=>[L(-15,0,15,0),A(0,0,12,0,180),W(.5),L(0,0,0,12),W(1)],e:()=>[RR(-7,-200,14,30,4),W(.5),L(-7,-185,7,-185),W(1)]},
 linL:{n:['Linear LED','Lineal LED'],c:'ilu',sp:['sala','com','coc','ofi','ban'],w:120,h:6,rs:'w',lt:{z:260,r:140,k:'l'},p:w=>[R(-w/2,-3,w,6),W(.5),L(-w/2+4,0,w/2-4,0),W(1)],e:w=>[R(-w/2,-262,w,4)]},
 track:{n:['Track with spots','Riel con spots'],c:'ilu',sp:['sala','com','coc','ofi'],w:150,h:10,rs:'w',lt:{z:250,r:190,k:'s'},p:w=>{const o=[L(-w/2,0,w/2,0),W(.5),L(-w/2,-1.5,-w/2,1.5),L(w/2,-1.5,w/2,1.5),W(1)];const n=Math.max(2,Math.round(w/50));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;o.push(C(x,0,4.5))}return o},e:w=>{const o=[L(-w/2,-262,w/2,-262)];const n=Math.max(2,Math.round(w/50));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;o.push(L(x,-262,x,-256),P([x-4,-256,x+4,-256,x+5,-246,x-5,-246],1))}return o}},
 cove:{n:['Hidden LED strip','Tira LED oculta'],c:'ilu',sp:['sala','dor','ban','coc'],w:200,h:4,rs:'w',lt:{z:250,r:90,k:'l'},p:w=>[DS(1),L(-w/2,0,w/2,0),DS(0)],e:w=>[L(-w/2,-246,w/2,-246),W(.5),DS(1),L(-w/2,-250,w/2,-250),DS(0),W(1)]},
 lampF:{n:['Floor lamp','Lámpara de pie'],c:'ilu',sp:['sala','dor','ofi'],w:45,h:45,lt:{z:160,r:200,k:'f'},p:()=>[C(0,0,22),W(.5),C(0,0,3.5),W(1)],e:()=>[L(-15,0,15,0),L(0,0,0,-145),P([-22,-145,22,-145,15,-178,-15,-178],1)]},
 lampT:{n:['Table lamp','Lámpara de mesa'],c:'ilu',sp:['sala','dor','ofi'],w:34,h:34,lt:{z:115,r:150,k:'f'},p:()=>[C(0,0,17),W(.5),C(0,0,3),W(1)],e:()=>[L(-9,-75,9,-75),L(0,-75,0,-104),P([-17,-104,17,-104,11,-128,-11,-128],1)]},
 upl:{n:['In-ground uplight','Reflector de piso'],c:'ilu',sp:['ext','sala'],w:16,h:16,lt:{z:2,r:150,k:'u'},p:()=>[C(0,0,8),W(.5),C(0,0,4.5),W(1),D(0,0,1.5)],e:()=>[L(-10,0,10,0),P([-6,0,-7,-5,7,-5,6,0],0)]},
 bollard:{n:['Garden bollard','Bolardo de jardín'],c:'ilu',sp:['ext'],w:20,h:20,lt:{z:70,r:170,k:'b'},p:()=>[C(0,0,10),W(.5),C(0,0,5.5),W(1)],e:()=>[R(-8,-80,16,80),W(.5),L(-8,-70,8,-70),L(-8,-62,8,-62),W(1)]},
 post:{n:['Garden post light','Poste de jardín'],c:'ilu',sp:['ext'],w:30,h:30,lt:{z:330,r:420,k:'o'},p:()=>[C(0,0,15),W(.5),C(0,0,4),W(1)],e:()=>[L(-12,0,12,0),L(0,0,0,-320),P([-15,-320,15,-320,9,-345,-9,-345],1),L(-10,-312,10,-312)]}
};
/* default elevation sizes (for resizable ones h means elevation height) */

/* ---------- parametric (drawn with a line) ----------
 o.p: points in cm relative to the object origin; o.sd: side of the depth (+1/-1); o.f: per-segment flags (sofa: 'c' chaise); o.m: kitchen module types {"i:j":"sink"|"range"|"dw"} */
function offs(P,d,sd){/* mitered offset of a polyline */const n=P.length;const N=[];for(let i=0;i<n-1;i++){const dx=P[i+1][0]-P[i][0],dy=P[i+1][1]-P[i][1],L_=Math.hypot(dx,dy)||1;N.push([-dy/L_*sd,dx/L_*sd])}
  return P.map((p,j)=>{if(j===0)return [p[0]+N[0][0]*d,p[1]+N[0][1]*d];if(j===n-1)return [p[0]+N[n-2][0]*d,p[1]+N[n-2][1]*d];const a=N[j-1],b=N[j];const k=1+a[0]*b[0]+a[1]*b[1];return [p[0]+(a[0]+b[0])/k*d,p[1]+(a[1]+b[1])/k*d]})}
const seg=(A,B,u)=>[A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u];
const pl=pts=>P(fl(pts),0);
function sofaPar(o){const P_=o.p||[[0,0],[210,0]];if(P_.length<2)return [];const sd=o.sd||1,D_=90,f=o.f||{};const F=offs(P_,D_,sd),B=offs(P_,20,sd),n=P_.length;const out=[pl(P_),pl(F),L(P_[0][0],P_[0][1],F[0][0],F[0][1]),L(P_[n-1][0],P_[n-1][1],F[n-1][0],F[n-1][1])];
  for(let i=0;i<n-1;i++){const A=P_[i],Bp=P_[i+1];const len=Math.hypot(Bp[0]-A[0],Bp[1]-A[1]);if(len<1)continue;const ux=(Bp[0]-A[0])/len,uy=(Bp[1]-A[1])/len,nx=-uy*sd,ny=ux*sd;const at=(t,d)=>[A[0]+ux*t+nx*d,A[1]+uy*t+ny*d];
    const cross=(t,d0,d1,w)=>{const a=at(t,d0),b=at(t,d1);if(w)out.push(W(w));out.push(L(a[0],a[1],b[0],b[1]));if(w)out.push(W(1))};
    const t0=i===0?(f[i]==='c'?0:16):D_,t1=i===n-2?len-(f[i]==='c'?0:16):len;
    if(f[i]==='c'){if(i>0)cross(D_,0,D_);const a=at(t0,D_/2),b=at(t1-6,D_/2);out.push(W(.5),L(a[0],a[1],b[0],b[1]),W(1));continue}
    /* back cushion */const b0=i===0?B[0]:at(i>0&&f[i-1]==='c'?0:D_,20),b1=i===n-2?B[n-1]:(f[i+1]==='c'?at(len,20):B[i+1]);out.push(L(b0[0],b0[1],b1[0],b1[1]));
    if(i===0)cross(16,0,D_);if(i===n-2)cross(len-16,0,D_);
    const k=Math.max(1,Math.round((t1-t0)/68));for(let c=1;c<k;c++)cross(t0+(t1-t0)*c/k,20,D_)}
  return out}
function kitMods(o){const P_=o.p||[[0,0],[180,0]];const sd=o.sd||1,D_=60;const F=offs(P_,D_,sd);const out=[];for(let i=0;i<P_.length-1;i++){const A=P_[i],B=P_[i+1];const len=Math.hypot(B[0]-A[0],B[1]-A[1]);if(len<1)continue;const ux=(B[0]-A[0])/len,uy=(B[1]-A[1])/len;const nx=-uy*sd,ny=ux*sd;
    const t0=i>0?D_:0;const n=Math.max(1,Math.round((len-t0)/60));for(let j=0;j<n;j++){const a=t0+(len-t0)*j/n,b=t0+(len-t0)*(j+1)/n;out.push({i,j,a,b,A,ux,uy,nx,ny,k:(o.m||{})[i+':'+j]||''})}}return {mods:out,F}}
function kitPar(o){const P_=o.p||[[0,0],[180,0]];if(P_.length<2)return [];const {mods,F}=kitMods(o);const n=P_.length;const out=[pl(P_),pl(F),L(P_[0][0],P_[0][1],F[0][0],F[0][1]),L(P_[n-1][0],P_[n-1][1],F[n-1][0],F[n-1][1])];
  const pt=(m,t,d)=>[m.A[0]+m.ux*t+m.nx*d,m.A[1]+m.uy*t+m.ny*d];
  mods.forEach(m=>{if(m.j>0){const a=pt(m,m.a,0),b=pt(m,m.a,57);out.push(W(.5),L(a[0],a[1],b[0],b[1]),W(1))}
    const c=pt(m,(m.a+m.b)/2,30),ang=Math.atan2(m.uy,m.ux)*180/Math.PI+(m.nx*-m.uy+m.ny*m.ux<0?180:0);const w=m.b-m.a;
    if(m.k==='sink')out.push(...tr([RR(-Math.min(23,w/2-4),-15,Math.min(46,w-8),32,6),D(0,3,2.2),C(0,-21,2.5)],c[0],c[1],ang));
    else if(m.k==='range')out.push(...tr([C(-14,-12,9),C(14,-12,9),C(-14,12,9),C(14,12,9),W(.5),C(-14,-12,3.5),C(14,-12,3.5),C(-14,12,3.5),C(14,12,3.5),W(1)],c[0],c[1],ang));
    else if(m.k==='dw')out.push(...tr([W(.5),R(-w/2+4,-24,w-8,48),L(-w/2+4,-24,w/2-4,24),W(1)],c[0],c[1],ang))});
  /* counter edge */out.push(W(.6),pl(offs(P_,57,o.sd||1)),W(1));return out}
function floorPar(o){const P_=o.p||[[0,0],[600,0]];const x0=P_[0][0],x1=P_[P_.length-1][0],y=P_[0][1];return [L(x0,y,x1,y),P([x0+18,y-1,x0+28,y-13,x0+8,y-13],1),L(x0+4,y-13,x0+40,y-13),['t',x0+44,y-6,o.lab||'N.P.T. ±0.00',14]]}
function offsC(P,d,sd){/* closed polyline (last point = first) */const n=P.length;const Q=[P[n-2],...P,P[1]];return offs(Q,d,sd).slice(1,-1)}
function wallPar(o){const P_=o.p||[[0,0],[300,0]];if(P_.length<2)return [];const t=o.wt||15,n=P_.length;const cl=n>3&&Math.hypot(P_[0][0]-P_[n-1][0],P_[0][1]-P_[n-1][1])<1;
  const wc=o.wc||{},fa=Math.min(wc.a||0,t/3),fb=Math.min(wc.b||0,t/3),m=wc.m||'blk';const ofs=(d,sd)=>cl?offsC(P_,d,sd):offs(P_,d,sd);
  const A_=ofs(t/2,1),B_=ofs(t/2,-1);const out=o.ho?[]:[pl(A_),pl(B_)];
  if(!cl&&!o.ho){const nc=o.nc||[];if(!nc[0])out.push(L(A_[0][0],A_[0][1],B_[0][0],B_[0][1]));if(!nc[1])out.push(L(A_[n-1][0],A_[n-1][1],B_[n-1][0],B_[n-1][1]))}
  /* finish layers (plaster / tiles): a thin line where the core starts */
  if(!o.ho){if(fa>0)out.push(W(.45),pl(ofs(t/2-fa,1)),W(1));if(fb>0)out.push(W(.45),pl(ofs(t/2-fb,-1)),W(1))}
  if(o.hx===0)return out;const c0=-t/2+fb,c1=t/2-fa,ct=c1-c0;let sd_=7;const rr=(()=>{let z=(o.seed||1)*9301+49297;return ()=>(z=(z*9301+49297)%233280)/233280})();
  out.push(W(.42));
  for(let i=0;i<n-1;i++){const a=P_[i],b=P_[i+1];const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1)continue;const ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len,nx=-uy,ny=ux;const at=(s_,d)=>[a[0]+ux*s_+nx*d,a[1]+uy*s_+ny*d];
    const s0=(i>0||cl)?t/2:0,s1=len-((i<n-2||cl)?t/2:0);if(s1-s0<2)continue;const seg=(s_,d0,s2,d1)=>{const p=at(s_,d0),q=at(s2,d1);out.push(L(p[0],p[1],q[0],q[1]))};
    const diag=(st)=>{for(let s_=s0-ct;s_<s1;s_+=st*(1+(rr()-.5)*.7*HAND)){let u0=Math.max(0,(s0-s_)/ct),u1=Math.min(1,(s1-s_)/ct);if(u1-u0<.08)continue;seg(s_+u0*ct,c0+u0*ct,s_+u1*ct,c0+u1*ct)}};
    if(m==='blk'){diag(Math.max(7,ct*.75))}
    else if(m==='lad'){diag(Math.max(4,ct*.38))}
    else if(m==='con'){diag(Math.max(9,ct*.9));for(let s_=s0+4;s_<s1-2;s_+=9){const p=at(s_+rr()*5,c0+ct*(.2+rr()*.6));out.push(['d',p[0],p[1],.9])}}
    else if(m==='pie'){for(let s_=s0;s_<s1-4;){const w_=Math.min(s1-s_,ct*(.6+rr()*.7));const k=Math.max(1,Math.round(ct/22));for(let r_=0;r_<k;r_++){const d0=c0+ct*r_/k+1.2,d1=c0+ct*(r_+1)/k-1.2,j=rr()*3;out.push(P([...at(s_+1.5+j,d0),...at(s_+w_-1.5,d0+rr()),...at(s_+w_-1.5-rr()*2,d1),...at(s_+1.5,d1-rr())],1))}s_+=w_}}
    else if(m==='liv'){for(let s_=s0;s_<s1-1;s_+=40){const e=Math.min(s1,s_+40);seg(s_,c0,e,c1);seg(s_,c1,e,c0)}}
  }out.push(W(1));return out}
/* walls and slabs drawn in elevation / section (the app adds the face texture or the cut hatch) */
SYM._ew={n:['Wall (elevation / section)','Pared en alzado / corte'],c:'arq',w:300,h:15,rs:'w',eh:250,e:(w,h)=>[R(-w/2,-h,w,h)],p:(w,h)=>[R(-w/2,-h/2,w,h)]};
SYM._sl={n:['Slab (elevation / section)','Losa en alzado / corte'],c:'arq',w:400,h:20,rs:'w',eh:20,e:(w,h)=>[R(-w/2,-h,w,h)],p:(w,h)=>[R(-w/2,-h/2,w,h)]};

/* ---------- isometric: plan cm (X,Y) + height z → iso local units ---------- */
const C30=Math.cos(Math.PI/6),S30=.5;
const isoP=(X,Y,z)=>[(X-Y)*C30,(X+Y)*S30-(z||0)];
const BILL=/^(tree|palm|shrub|plant|person|child|lampF|lampT|bike|umb|post|bollard|upl|banana|grass|pot[A-Z]|vineW)/;
function isoH(key,o){const s=SYM[key];if(o&&o.ih)return o.ih;if(!s||!s.e)return s&&s.c==='ilu'?10:40;const b=bbox(s.e(s.w,s.eh||0));return Math.max(4,-b[1])}
/* primitives (plan) → iso primitives at height z, after rotating a (rad) and mirroring */
function isoPrims(list,z,a,fx){const c=Math.cos(a||0),s=Math.sin(a||0);const P=(x,y)=>{if(fx)x=-x;return isoP(x*c-y*s,x*s+y*c,z)};const out=[];const ring=(cx,cy,rx,ry,a0,a1,n)=>{const q=[];for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n;q.push(...P(cx+Math.cos(t)*rx,cy+Math.sin(t)*ry))}return q};
  for(const q of list){const k=q[0];
    if(k==='l'){out.push(['l',...P(q[1],q[2]),...P(q[3],q[4])])}
    else if(k==='r'||k==='rr'){const [x,y,w,h]=[q[1],q[2],q[3],q[4]];out.push(['p',[...P(x,y),...P(x+w,y),...P(x+w,y+h),...P(x,y+h)],true])}
    else if(k==='c'){const q2=ring(q[1],q[2],q[3],q[3],0,Math.PI*2,20);q2.length-=2;out.push(['s',q2,true])}
    else if(k==='e'){const q2=ring(q[1],q[2],q[3],q[4],0,Math.PI*2,20);q2.length-=2;out.push(['s',q2,true])}
    else if(k==='a'){out.push(['s',ring(q[1],q[2],q[3],q[3],q[4]*Math.PI/180,q[5]*Math.PI/180,10),false])}
    else if(k==='p'||k==='s'){const pts=[];for(let i=0;i<q[1].length;i+=2)pts.push(...P(q[1][i],q[1][i+1]));out.push([k,pts,q[2]])}
    else if(k==='d'){out.push(['d',...P(q[1],q[2]),q[3]])}
    else if(k==='w'||k==='ds')out.push(q)}
  return out}
/* a piece of furniture in iso: its plan drawing on top, the visible sides of its box below */
function isoBox(b,H,a,fx){const c=Math.cos(a||0),s=Math.sin(a||0);const R=(x,y)=>{if(fx)x=-x;return [x*c-y*s,x*s+y*c]};const C=[[b[0],b[1]],[b[0]+b[2],b[1]],[b[0]+b[2],b[1]+b[3]],[b[0],b[1]+b[3]]].map(p=>R(p[0],p[1]));
  /* the corner nearest to the viewer has the largest X+Y */let ni=0;C.forEach((p,i)=>{if(p[0]+p[1]>C[ni][0]+C[ni][1])ni=i});const prv=C[(ni+3)%4],cur=C[ni],nxt=C[(ni+1)%4];const o=[];
  [prv,cur,nxt].forEach(p=>o.push(['l',...isoP(p[0],p[1],0),...isoP(p[0],p[1],H)]));o.push(['l',...isoP(prv[0],prv[1],0),...isoP(cur[0],cur[1],0)],['l',...isoP(cur[0],cur[1],0),...isoP(nxt[0],nxt[1],0)]);return {lines:o,fp:C}}
function isoFurn(key,w,h,o){const s=SYM[key];if(!s)return [];if(s.st){const b=bbox(s.p(w||s.w,h||s.h,{...(o||{}),key}));return isoBox(b,(o&&o.H)||280,o&&o.a,o&&o.fx).lines}if(o&&o.fu&&s.c==='abe'){const u=o.fu,W=w||s.w,Hh=h||s.eh||120;const q=(sv,z)=>isoP(u[0]*sv,u[1]*sv,z);if(s.vano)return vanoIso(key,o,W,Hh,q);return [['p',[...q(-W/2,0),...q(W/2,0),...q(W/2,Hh),...q(-W/2,Hh)],true]]}if(s.iso)return s.iso(w||s.w,h,o);if(BILL.test(key)&&s.e)return s.e(w||s.w,s.eh||0);const pr=s.p(w||s.w,h||s.h);const b=bbox(pr);const H=isoH(key,o);const bx_=isoBox(b,H,o&&o.a,o&&o.fx);return [...isoPrims(pr,H,o&&o.a,o&&o.fx),...bx_.lines]}
/* iso wall: polyline p (plan cm), thickness t, height h. Wireframe used for size and selection; the app paints the faces. */
function isoWallPar(o){const P_=o.p||[[0,0],[300,0]];if(P_.length<2)return [];const t=o.wt||15,H=o.h||250;const A_=offs(P_,t/2,1),B_=offs(P_,t/2,-1);const out=[];const pl3=(Q,z)=>{const q=[];Q.forEach(p=>q.push(...isoP(p[0],p[1],z)));return ['p',q,false]};
  out.push(pl3(A_,H),pl3(B_,H),pl3(A_,0),pl3(B_,0));const n=P_.length;[0,n-1].forEach(i=>{out.push(['l',...isoP(A_[i][0],A_[i][1],H),...isoP(B_[i][0],B_[i][1],H)])});for(let i=0;i<n;i++){out.push(['l',...isoP(A_[i][0],A_[i][1],0),...isoP(A_[i][0],A_[i][1],H)],['l',...isoP(B_[i][0],B_[i][1],0),...isoP(B_[i][0],B_[i][1],H)])}return out}
/* ---------- parametric stairs: straight (I), L and U, with landing or winders ---------- */
const STT=28;
function stairCfg(w,h,o){o=o||{};const s=SYM[o.key]||{};const H=o.H||280;const n=Math.max(3,Math.round(H/17.5));const sk=o.sk||s.sk||'I';const ld=o.ld!=null?!!o.ld:s.ld!=null?!!s.ld:true;const sw=Math.max(40,Math.min(o.sw||100,sk==='U'?w/2:w,h));return {H,n,rz:H/n,T:n-1,sk,ld,sw}}
function stairSteps(w,h,o){const c=stairCfg(w,h,o);const S=[];let z=0;
  const flight=(x0,y0,ux,uy,vx,vy,len,k,wd)=>{for(let i=0;i<k;i++){const a=len*i/k,b=len*(i+1)/k;const p=(s,t)=>[x0+ux*s+vx*t,y0+uy*s+vy*t];z+=c.rz;S.push({q:[p(a,0),p(b,0),p(b,wd),p(a,wd)],z,f:1})}};
  const land=q=>{z+=c.rz;S.push({q,z,ld:1})};
  const wind=(Ic,path)=>{/* 3 winders in a corner square: Ic inner corner, path = [A0,O,B0] outer boundary */const [A0,O,B0]=path;const m=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];const p1=m(A0,O,2/3),p2=m(O,B0,1/3);[[Ic,A0,p1],[Ic,p1,O,p2],[Ic,p2,B0]].forEach(q=>{z+=c.rz;S.push({q,z,w:1})})};
  const L2=w/2,H2=h/2,sw=c.sw;
  if(c.sk==='S'){const Rr=Math.min(w,h)/2,r0=Math.min(10,Rr*.15),al=2*Math.PI/c.n;const a0=Math.PI/2;for(let i=0;i<c.T;i++){const ta=a0-i*al,tb=a0-(i+1)*al;const q=[];const m=6;q.push([Math.cos(ta)*r0,Math.sin(ta)*r0],[Math.cos(tb)*r0,Math.sin(tb)*r0]);for(let j=0;j<=m;j++){const t_=tb+(ta-tb)*j/m;q.push([Math.cos(t_)*Rr,Math.sin(t_)*Rr])}z+=c.rz;S.push({q,z,th:6,sp:1})}const col=[];for(let j=0;j<16;j++){const t_=j/16*2*Math.PI;col.push([Math.cos(t_)*r0,Math.sin(t_)*r0])}S.push({q:col,z:c.H,th:c.H,col:1});return {S,c}}
  if(c.sk==='I'){if(c.ld&&c.T>=4){const k1=Math.ceil((c.T-1)/2),k2=c.T-1-k1;const ldD=Math.min(sw,h*.4);const run=h-ldD;const l1=run*k1/(k1+k2);flight(-L2,H2,0,-1,1,0,l1,k1,w);land([[-L2,H2-l1],[L2,H2-l1],[L2,H2-l1-ldD],[-L2,H2-l1-ldD]]);flight(-L2,H2-l1-ldD,0,-1,1,0,run-l1,k2,w)}else flight(-L2,H2,0,-1,1,0,h,c.T,w)}
  else if(c.sk==='L'){const len1=Math.max(10,h-sw),len2=Math.max(10,w-sw);const nT=c.T-(c.ld?1:3);const k1=Math.max(1,Math.round(nT*len1/(len1+len2))),k2=Math.max(1,nT-k1);flight(-L2,H2,0,-1,1,0,len1,k1,sw);const Ic=[-L2+sw,-H2+sw];if(c.ld)land([[-L2,-H2+sw],[-L2+sw,-H2+sw],[-L2+sw,-H2],[-L2,-H2]]);else wind(Ic,[[-L2,-H2+sw],[-L2,-H2],[-L2+sw,-H2]]);flight(-L2+sw,-H2+sw,1,0,0,-1,len2,k2,sw)}
  else{const len=Math.max(10,h-sw);const gap=Math.max(0,w-2*sw);const nT=c.T-(c.ld?1:(gap>5?7:6));const k1=Math.max(1,Math.ceil(nT/2)),k2=Math.max(1,nT-k1);flight(-L2,H2,0,-1,1,0,len,k1,sw);
    if(c.ld)land([[-L2,-H2+sw],[L2,-H2+sw],[L2,-H2],[-L2,-H2]]);else{wind([-L2+sw,-H2+sw],[[-L2,-H2+sw],[-L2,-H2],[-L2+sw,-H2]]);if(gap>5){z+=c.rz;S.push({q:[[-L2+sw,-H2+sw],[L2-sw,-H2+sw],[L2-sw,-H2],[-L2+sw,-H2]],z,w:1})}wind([L2-sw,-H2+sw],[[L2-sw,-H2],[L2,-H2],[L2,-H2+sw]])}
    flight(L2,-H2+sw,0,1,-1,0,len,k2,sw)}
  return {S,c}}
function stairP(w,h,o){const {S,c}=stairSteps(w,h,o);const out=[];S.forEach(s=>out.push(P(fl(s.q),1)));const cen=q=>[q.reduce((a,p)=>a+p[0],0)/q.length,q.reduce((a,p)=>a+p[1],0)/q.length];const path=S.filter(s=>!s.col).map(s=>cen(s.q));if(path.length>1){const a=path[0],b=path[path.length-1];out.push(W(.6),P(fl([[a[0],a[1]+12],...path]),0),C(a[0],a[1]+12,4));const p_=path[path.length-2];const d=[b[0]-p_[0],b[1]-p_[1]];const L_=Math.hypot(...d)||1;const u=[d[0]/L_,d[1]/L_];out.push(P(fl([[b[0]-u[0]*14-u[1]*7,b[1]-u[1]*14+u[0]*7],b,[b[0]-u[0]*14+u[1]*7,b[1]-u[1]*14-u[0]*7]]),0),W(1));out.push(['t',a[0]+8,a[1]+8,'SUBE',12])}return out}
function stairE(w,h,o){const c=stairCfg(w,h,{...(o||{}),H:h||(o&&o.H)||280});const out=[];if(c.sk==='S'){const pw=(o&&o.pw)||w;const r=stairSteps(pw,pw,{...(o||{}),H:c.H});r.S.forEach(s_=>{const xs=s_.q.map(p=>p[0]);const x0=Math.min(...xs),x1=Math.max(...xs);if(s_.col){out.push(L(x0,0,x0,-c.H),L(x1,0,x1,-c.H));return}out.push(R(x0,-s_.z,x1-x0,5))});out.push(W(.5),L(-pw/2,-c.H,-pw/2,-c.H+c.rz),L(pw/2,-c.H,pw/2,-c.H+c.rz),W(1));return out}const rz=c.rz,T=c.T,n=c.n;let x=-w/2,y=0;const pts=[[x,y]];const saw=(k,run,dir)=>{for(let i=0;i<k;i++){y-=rz;pts.push([x,y]);x+=run*dir;pts.push([x,y])}};const up=()=>{y-=rz;pts.push([x,y])};const rail=(a,b)=>out.push(W(.5),L(a[0],a[1]-90,b[0],b[1]-90),L(a[0],a[1],a[0],a[1]-90),L(b[0],b[1],b[0],b[1]-90),W(1));
  if(c.sk==='I'&&!(c.ld&&T>=4)){const t=w/T;saw(T,t,1);up();out.push(P(fl(pts),0),L(-w/2+t,0,w/2,-c.H+rz*1.2));rail([-w/2+t*.5,-rz],[w/2-t*.5,-c.H+rz]);return out}
  const ldW=Math.min(c.sw,w*.35);const wind=!c.ld&&c.sk!=='I';
  if(c.sk==='I'){const k1=Math.ceil((T-1)/2),k2=T-1-k1;const t=(w-ldW)/(k1+k2);saw(k1,t,1);up();const l0=[x,y];x+=ldW;pts.push([x,y]);saw(k2,t,1);up();out.push(P(fl(pts),0),L(-w/2+t,0,l0[0],l0[1]+rz),L(l0[0],l0[1]+rz*.4,l0[0]+ldW,l0[1]+rz*.4),L(l0[0]+ldW,l0[1]+rz*.4,w/2,-c.H+rz*1.2));rail([-w/2+t*.5,-rz],[l0[0]-t*.5,l0[1]+rz]);rail([l0[0]+ldW+t*.5,l0[1]-rz],[w/2-t*.5,-c.H+rz]);return out}
  const nT=T-(c.ld?1:3);const k1=Math.max(1,Math.ceil(nT/2));const t=(w-ldW)/k1;saw(k1,t,1);up();const l0=[x,y];
  if(wind){for(let i=0;i<3;i++){x+=ldW/3;pts.push([x,y]);if(i<2)up()}}else{x+=ldW;pts.push([x,y])}
  const z1=-y;const rest=Math.max(1,Math.round((c.H-z1)/rz));out.push(P(fl(pts),0),L(x,y,x,0),L(-w/2+t,0,l0[0],l0[1]+rz));rail([-w/2+t*.5,-rz],[l0[0]-t*.5,l0[1]+rz]);
  if(c.sk==='L'){for(let i=1;i<=rest;i++)out.push(L(x-ldW,y-i*rz,x,y-i*rz));out.push(L(x-ldW,y,x-ldW,y-rest*rz),L(x,y,x,y-rest*rz))}
  else{const q=[[x-ldW,y]];let xx=x-ldW,yy=y;for(let i=0;i<rest-1;i++){yy-=rz;q.push([xx,yy]);xx-=t;q.push([xx,yy])}yy-=rz;q.push([xx,yy]);out.push(DS(1),P(fl(q),0),DS(0))}
  return out}
function stairDef(key,H,sw){const s=SYM[key]||{};H=H||280;sw=sw||100;if(s.sk==='S')return [160,160];const T=Math.max(3,Math.round(H/17.5))-1;const sk=s.sk||'I',ld=!!s.ld;
  if(sk==='I')return ld?[sw,(T-1)*STT+sw]:[sw,T*STT];
  if(sk==='L'){const nT=T-(ld?1:3);const k1=Math.ceil(nT/2),k2=nT-k1;return [sw+k2*STT,sw+k1*STT]}
  const nT=T-(ld?1:7);const k1=Math.ceil(nT/2);return [2*sw+20,sw+k1*STT]}
function northP(w){const r=w/2;return [C(0,0,r*.72),P([0,-r,-r*.34,r*.5,0,r*.24],1),['pf',[0,-r,r*.34,r*.5,0,r*.24]],L(0,r*.24,0,r*.72),['t',-r*.17,-r*1.06,'N',Math.round(r*.5)],L(0,-r*1.6,0,-r*1.58)]}
/* parametric roofs: o.rt G gable | H hip | S shed | F flat, o.rp slope %, o.rz eave height (iso). Plan: outline, ridge, hips, slope arrows. */
function roofGeo(w,h,o){const rt=(o&&o.rt)||'G',sp=((o&&o.rp)||30)/100;const long=w>=h;const run=rt==='S'?h:(long?h:w)/2;const rise=rt==='F'?0:run*sp;return {rt,sp,long,rise}}
function roofArrow(x0,y0,x1,y1,lab,fs){const a=Math.atan2(y1-y0,x1-x0),hd=fs*.7;return [L(x0,y0,x1,y1),L(x1,y1,x1-Math.cos(a-.45)*hd,y1-Math.sin(a-.45)*hd),L(x1,y1,x1-Math.cos(a+.45)*hd,y1-Math.sin(a+.45)*hd),['t',(x0+x1)/2+Math.cos(a+1.57)*fs*.9-fs*.9,(y0+y1)/2+Math.sin(a+1.57)*fs*.9+fs*.35,lab,Math.round(fs)]]}
function roofP(w,h,o){const g=roofGeo(w,h,o);const W=w/2,H=h/2;const out=[R(-W,-H,w,h)];const fs=Math.max(14,Math.min(w,h)*.07);const lab=(g.rt==='F'?2:Math.round(g.sp*100))+'%';
  if(g.rt==='G'){if(g.long){out.push(L(-W,0,W,0),...roofArrow(0,-H*.15,0,-H*.75,lab,fs),...roofArrow(0,H*.15,0,H*.75,lab,fs))}else{out.push(L(0,-H,0,H),...roofArrow(-W*.15,0,-W*.75,0,lab,fs),...roofArrow(W*.15,0,W*.75,0,lab,fs))}}
  else if(g.rt==='H'){if(g.long){const r=W-H;out.push(L(-r,0,r,0),L(-W,-H,-r,0),L(-W,H,-r,0),L(W,-H,r,0),L(W,H,r,0),...roofArrow(0,-H*.15,0,-H*.75,lab,fs),...roofArrow(0,H*.15,0,H*.75,lab,fs))}else{const r=H-W;out.push(L(0,-r,0,r),L(-W,-H,0,-r),L(W,-H,0,-r),L(-W,H,0,r),L(W,H,0,r),...roofArrow(-W*.15,0,-W*.75,0,lab,fs),...roofArrow(W*.15,0,W*.75,0,lab,fs))}}
  else if(g.rt==='S'){out.push(...roofArrow(0,-H*.6,0,H*.6,lab,fs))}
  else{const i=15;out.push(R(-W+i,-H+i,w-2*i,h-2*i),...roofArrow(-W*.3,0,W*.3,0,lab,fs))}return out}
function roofE(w,h,o){const g=roofGeo(w,h,o);const W=w/2,r=g.rise,f=15;const out=[];
  if(g.rt==='F'){out.push(R(-W,-30,w,30))}
  else if(g.rt==='S'){out.push(['p',[-W,0,W,0,W,-r,-W,-r],true],L(-W,-f,W,-f))}
  else if(g.rt==='G'){if(g.long)out.push(['p',[-W,0,W,0,W,-r,-W,-r],true],L(-W,-f,W,-f));else out.push(['p',[-W,0,W,0,0,-r],true],L(-W+f/g.sp*.0,-0,-W,0))}
  else{const tw=g.long?Math.max(0,W-(h/2)):0;out.push(['p',[-W,0,W,0,tw,-r,-tw,-r],true],L(-W,-f,W,-f))}return out}
function roofI(w,h,o){const g=roofGeo(w,h,o);const z0=(o&&o.rz!=null)?o.rz:250;const a=(o&&o.a)||0,fx=o&&o.fx;const c=Math.cos(a),s=Math.sin(a);const Rr=(x,y)=>{if(fx)x=-x;return [x*c-y*s,x*s+y*c]};const W=w/2,H=h/2;const P3=(x,y,z)=>{const q=Rr(x,y);return [q[0],q[1],z]};
  const C=[P3(-W,-H,z0),P3(W,-H,z0),P3(W,H,z0),P3(-W,H,z0)];const zt=z0+g.rise;let F=[];
  if(g.rt==='F'){const T=C.map(p=>[p[0],p[1],z0+30]);F=[[C[0],C[1],T[1],T[0]],[C[1],C[2],T[2],T[1]],[C[2],C[3],T[3],T[2]],[C[3],C[0],T[0],T[3]],T]}
  else if(g.rt==='S'){const B0=P3(-W,-H,zt),B1=P3(W,-H,zt);F=[[C[0],C[1],B1,B0],[C[1],C[2],B1],[C[3],C[0],B0],[B0,B1,C[2],C[3]]]}
  else if(g.rt==='G'){if(g.long){const r0=P3(-W,0,zt),r1=P3(W,0,zt);F=[[C[0],C[1],r1,r0],[C[3],C[2],r1,r0],[C[0],C[3],r0],[C[1],C[2],r1]]}else{const r0=P3(0,-H,zt),r1=P3(0,H,zt);F=[[C[0],C[3],r1,r0],[C[1],C[2],r1,r0],[C[0],C[1],r0],[C[3],C[2],r1]]}}
  else{if(g.long){const k=W-H,r0=P3(-k,0,zt),r1=P3(k,0,zt);F=[[C[0],C[1],r1,r0],[C[3],C[2],r1,r0],[C[0],C[3],r0],[C[1],C[2],r1]]}else{const k=H-W,r0=P3(0,-k,zt),r1=P3(0,k,zt);F=[[C[0],C[3],r1,r0],[C[1],C[2],r1,r0],[C[0],C[1],r0],[C[3],C[2],r1]]}}
  F.sort((A,B)=>A.reduce((m,p)=>m+p[0]+p[1]+p[2]*.2,0)/A.length-B.reduce((m,p)=>m+p[0]+p[1]+p[2]*.2,0)/B.length);const out=[];
  F.forEach(f=>{const pts=f.flatMap(p=>isoP(p[0],p[1],p[2]));const nz=(()=>{const u=[f[1][0]-f[0][0],f[1][1]-f[0][1],f[1][2]-f[0][2]],v=[f[2][0]-f[0][0],f[2][1]-f[0][1],f[2][2]-f[0][2]];const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const L_=Math.hypot(...n)||1;return Math.abs(n[2]/L_)})();out.push(['pw',pts,nz>.95?'#FFFFFF':nz>.5?'#F1F2F0':'#E2E4E1'],['p',pts,true])});return out}
SYM.roof={n:['Roof','Techo'],c:'tec',sp:['ext'],w:900,h:700,rs:'wh',rf:1,eh:120,p:(w,h,o)=>roofP(w,h,o||{}),e:(w,h,o)=>roofE(w,(o&&o.h)||h,o||{})};
SYM.north={n:["North arrow","Norte"],c:"not",sp:["sala","ext"],w:140,h:140,p:w=>northP(w||140)};
const STK={I0:'stI',I1:'stIL',L1:'stL',L0:'stLw',U1:'stU',U0:'stUw',S0:'stS',S1:'stS'};
[['stI','I',0,['Straight stair','Escalera recta']],['stIL','I',1,['Straight stair, landing','Escalera recta con descanso']],['stL','L',1,['L stair, landing','Escalera en L con descanso']],['stLw','L',0,['L stair, winders','Escalera en L sin descanso']],['stU','U',1,['U stair, landing','Escalera en U con descanso']],['stUw','U',0,['U stair, winders','Escalera en U sin descanso']],['stS','S',0,['Spiral stair','Escalera de caracol']]].forEach(([k,sk,ld,n])=>{SYM[k]={n,c:'esc',sp:['sala','ext'],st:1,sk,ld,eh:280,rs:'wh',p:(w,h,o)=>stairP(w,h,o),e:(w,h,o)=>stairE(w,h,o)};const d=stairDef(k,280,100);SYM[k].w=d[0];SYM[k].h=d[1];SYM[k].ew=sk==='I'?d[1]:sk==='S'?160:Math.max(d[0],d[1])});

/* ---------- 3D iso models: every library piece as small solids (local cm: x across, y depth with the back at -y, z up) ---------- */
const M3=(()=>{
let SL=[];const V3=[1,1,1];
const sol=(F,o)=>{o=o||{};const s={F,ds:o.ds,fill:o.fill,lw:o.lw,dec:[],wire:o.wire||null};SL.push(s);return s};
const nrm=f=>{let x=0,y=0,z=0;for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1])}return [x,y,z]};
/* rings of 3D points; side faces between consecutive rings, caps at both ends */
const RG=(rings,o)=>{o=o||{};const F=[];const n=rings[0].length;for(let r=0;r<rings.length-1;r++){const A=rings[r],B=rings[r+1];for(let i=0;i<n;i++){const j=(i+1)%n;const f=[A[i],A[j],B[j],B[i]];if(o.sm)f.sm=1;F.push(f)}}const ar=q=>Math.hypot(...nrm(q));if(!o.nc){if(ar(rings[0])>.5)F.push(rings[0].slice());const L_=rings[rings.length-1];if(ar(L_)>.5)F.push(L_.slice())}return sol(F,o)};
const ring2=(p,z)=>p.map(q=>[q[0],q[1],z]);
const Pr=(p0,z0,p1,z1,o)=>RG([ring2(p0,z0),ring2(p1,z1)],o);
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const B=(x0,y0,z0,x1,y1,z1,o)=>Pr(rect(x0,y0,x1,y1),z0,rect(x0,y0,x1,y1),z1,o);
const circ=(cx,cy,rx,ry,n)=>{n=n||16;const q=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;q.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*(ry==null?rx:ry)])}return q};
const Cy=(cx,cy,z0,z1,rx,ry,n,o)=>Pr(circ(cx,cy,rx,ry,n),z0,circ(cx,cy,rx,ry,n),z1,{sm:1,...(o||{})});
const Cn=(cx,cy,z0,z1,r0,r1,n,o)=>Pr(circ(cx,cy,r0,r0,n),z0,circ(cx,cy,r1,r1,n),z1,{sm:1,...(o||{})});
/* profile of [rx,z] (or [rx,ry,z]) revolved around (cx,cy) */
const Rev=(cx,cy,prof,n,o)=>RG(prof.map(q=>ring2(circ(cx,cy,Math.max(.01,q[0]),q.length>2?Math.max(.01,q[1]):Math.max(.01,q[0]),n||16),q[q.length-1])),{sm:1,...(o||{})});
const Ball=(cx,cy,cz,rx,ry,rz,n)=>{const pr=[];const k=5;for(let i=0;i<=k;i++){const t=-Math.PI/2+Math.PI*i/k;pr.push([Math.cos(t)*rx,Math.cos(t)*ry,cz+Math.sin(t)*rz])}return Rev(cx,cy,pr,n||14)};
/* cylinder along x (wheels) */
const CyX=(x0,x1,cy,cz,r,n)=>{n=n||16;const R_=x=>{const q=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;q.push([x,cy+Math.cos(a)*r,cz+Math.sin(a)*r])}return q};return RG([R_(x0),R_(x1)],{sm:1})};
const Flat=(pts,o)=>sol([pts],{ds:1,...(o||{})});
const Wire=(pts,o)=>sol([],{wire:pts,...(o||{})});
/* decal on the last solid: polyline pts (3D), drawn when normal n faces the viewer */
const dec=(pts,n,cl,fill)=>{const s=SL[SL.length-1];s.dec.push({p:pts,n,cl:!!cl,fill})};
const decR=(ax,x0,z0,x1,z1,v,fill)=>{/* rectangle on a face: ax 'y' = front face at y=v (x,z), 'x' = side face at x=v (y,z), 'z' = top at z=v (x,y) */const P_=ax==='y'?[[x0,v,z0],[x1,v,z0],[x1,v,z1],[x0,v,z1]]:ax==='x'?[[v,x0,z0],[v,x1,z0],[v,x1,z1],[v,x0,z1]]:[[x0,z0,v],[x1,z0,v],[x1,z1,v],[x0,z1,v]];dec(P_,ax==='y'?[0,1,0]:ax==='x'?[1,0,0]:[0,0,1],1,fill)};
const decL=(a,b,n)=>dec([a,b],n,0);
const decC=(ax,cx,cz,r,v,ry,fill)=>{const q=[];for(let i=0;i<20;i++){const t=i/20*Math.PI*2;const u=cx+Math.cos(t)*r,w=cz+Math.sin(t)*(ry==null?r:ry);q.push(ax==='y'?[u,v,w]:ax==='x'?[v,u,w]:[u,w,v])}dec(q,ax==='y'?[0,1,0]:ax==='x'?[1,0,0]:[0,0,1],1,fill)};
/* map every point of solids i0.. through f(x,y) → [x,y] */
const xf=(i0,f)=>{const seen=new Set();const mp=p=>{if(seen.has(p))return;seen.add(p);const q=f(p[0],p[1]);p[0]=q[0];p[1]=q[1]};for(let i=i0;i<SL.length;i++){const s=SL[i];s.F.forEach(fc=>fc.forEach(mp));if(s.wire)s.wire.forEach(mp);s.dec.forEach(d=>{d.p.forEach(mp);const z0=f(0,0),t=f(d.n[0],d.n[1]);d.n=[t[0]-z0[0],t[1]-z0[1],d.n[2]]})}};
const put=(i0,dx,dy,deg)=>{const a=(deg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);xf(i0,(x,y)=>[x*c-y*s+dx,x*s+y*c+dy])};
const at=fn=>{const i0=SL.length;fn();return i0};

/* ----- shared pieces ----- */
const legs=(x0,y0,x1,y1,z,t,i)=>{i=i||0;t=t||4;[[x0+i,y0+i],[x1-i-t,y0+i],[x0+i,y1-i-t],[x1-i-t,y1-i-t]].forEach(([x,y])=>B(x,y,0,x+t,y+t,z))};
const chair=()=>{legs(-22,-24,22,25,44,3);B(-22,-24,44,22,25,48);Pr(rect(-22,-24,22,-20),48,rect(-22,-28,22,-24),92)};
const stool=H=>{H=H||75;[[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([a,b])=>Pr(rect(a*16-1.5,b*16-1.5,a*16+1.5,b*16+1.5),0,rect(a*12-1.5,b*12-1.5,a*12+1.5,b*12+1.5),H-5));Cy(0,0,H-5,H,19)};
const sofa=(w,n,D)=>{D=D||90;const a=14,y0=-D/2,y1=D/2;legs(-w/2,y0,w/2,y1,8,4,3);B(-w/2,y0,8,-w/2+a,y1,62);B(w/2-a,y0,8,w/2,y1,62);B(-w/2+a,y0,8,w/2-a,y0+18,80);B(-w/2+a,y0+18,8,w/2-a,y1,30);
  for(let i=0;i<n;i++){const x0=-w/2+a+(w-2*a)*i/n,x1=-w/2+a+(w-2*a)*(i+1)/n;B(x0+.6,y0+18,30,x1-.6,y1-1,44);Pr(rect(x0+.6,y0+18,x1-.6,y0+34),44,rect(x0+.6,y0+18,x1-.6,y0+28),78)}};
const bed=(w,l)=>{B(-w/2,-l/2-6,0,w/2,-l/2,105);legs(-w/2,-l/2,w/2,l/2,8,5);B(-w/2,-l/2,8,w/2,l/2,30);B(-w/2+2,-l/2,30,w/2-2,-l/2+56,52);B(-w/2,-l/2+56,30,w/2,l/2+1,55);B(-w/2,-l/2+56,55,w/2,-l/2+74,58);
  const n=w>=120?2:1;const pw=(w-24-(n-1)*6)/n;for(let i=0;i<n;i++){const x=-w/2+12+i*(pw+6);Pr(rect(x,-l/2+6,x+pw,-l/2+42),52,rect(x+2,-l/2+8,x+pw-2,-l/2+40),64)}};
const cabRun=(w,up)=>{B(-w/2,-30,0,w/2,24,10);B(-w/2,-30,10,w/2,30,86);const n=Math.max(1,Math.round(w/60));for(let i=1;i<n;i++){const x=-w/2+w*i/n;decL([x,30,10],[x,30,86],[0,1,0])}for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;decL([x-6,30,78],[x+6,30,78],[0,1,0])}B(-w/2,-30,86,w/2,31,90);
  if(up){B(-w/2,-30,150,w/2,5,220);for(let i=1;i<n;i++){const x=-w/2+w*i/n;decL([x,5,150],[x,5,220],[0,1,0])}for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;decL([x-6,5,158],[x+6,5,158],[0,1,0])}}};
const faucet=(x,y,z,r)=>{Cy(x,y,z,z+14,1.6,null,8);B(x-1,y,z+12,x+1,y+(r||9),z+14)};
const man=(sc,pose)=>{const k=sc||1,Z=v=>v*k,X=v=>v*k;const legsW=pose==='w';
  if(pose==='s'){/* sitting */B(X(-11),X(22),0,X(-2),X(30),Z(45));B(X(2),X(22),0,X(11),X(30),Z(45));B(X(-11),X(-20),Z(45),X(-2),X(30),Z(56));B(X(2),X(-20),Z(45),X(11),X(30),Z(56));
    Pr(rect(X(-16),X(-30),X(16),X(-14)),Z(56),rect(X(-20),X(-32),X(20),X(-16)),Z(112));Cy(0,X(-23),Z(112),Z(118),X(5));Ball(0,X(-23),Z(129),X(9),X(10),X(12));B(X(-25),X(-28),Z(70),X(-20),X(-4),Z(76));B(X(20),X(-28),Z(70),X(25),X(-4),Z(76));return}
  if(legsW){Pr(rect(X(-11),X(12),X(-2),X(22)),0,rect(X(-11),X(-5),X(-2),X(5)),Z(82));Pr(rect(X(2),X(-22),X(11),X(-12)),0,rect(X(2),X(-5),X(11),X(5)),Z(82))}
  else{B(X(-11),X(-5),0,X(-2),X(5),Z(82));B(X(2),X(-5),0,X(11),X(5),Z(82))}
  if(pose==='f'){Pr(rect(X(-19),X(-12),X(19),X(12)),Z(48),rect(X(-14),X(-8),X(14),X(8)),Z(96));Pr(rect(X(-14),X(-8),X(14),X(8)),Z(96),rect(X(-18),X(-9),X(18),X(9)),Z(138))}
  else Pr(rect(X(-17),X(-9),X(17),X(9)),Z(82),rect(X(-21),X(-10),X(21),X(10)),Z(140));
  Cy(0,0,Z(pose==='f'?138:140),Z(146),X(5),null,10);Ball(0,0,Z(157),X(9),X(10),X(12));if(pose==='f')Ball(0,X(-3),Z(160),X(10),X(10),X(11));
  const ax=pose==='f'?21:24;if(legsW){Pr(rect(X(-ax-4),X(-3),X(-ax),X(3)),Z(136),rect(X(-ax-4),X(-16),X(-ax),X(-10)),Z(88));Pr(rect(X(ax),X(-3),X(ax+4),X(3)),Z(136),rect(X(ax),X(10),X(ax+4),X(16)),Z(88))}
  else{B(X(-ax-5),X(-4),Z(86),X(-ax),X(4),Z(136));B(X(ax),X(-4),Z(86),X(ax+5),X(4),Z(136))}};
const eH=k=>{const s=SYM[k];if(!s||!s.e)return 0;const b=bbox(s.e(s.w,s.eh||0));return -b[1]};
const tree=(w,H,seed,kind)=>{const r=rng(seed||7);const tr_=w*.035;if(kind==='C'){Cy(0,0,0,H*.12,Math.max(6,tr_),null,10);Rev(0,0,[[w*.12,H*.08],[w*.42,H*.3],[w*.45,H*.55],[w*.3,H*.85],[w*.06,H]],14);return}
  if(kind==='G'){Cn(0,0,0,H*.45,w*.04,w*.03,12);[[-1,0],[1,.4],[.2,-1]].forEach(([a,b])=>{const L_=w*.22;Pr(circ(0,0,w*.022,null,8),H*.42,circ(a*L_,b*L_,w*.014,null,8),H*.68)});Ball(0,0,H*.74,w*.46,w*.44,H*.14,18);for(let i=0;i<5;i++){const a=i/5*6.28+r();Ball(Math.cos(a)*w*.28,Math.sin(a)*w*.28,H*.82,w*.17,w*.17,H*.1,12)}return}
  Cn(0,0,0,H*.45,tr_*1.2,tr_*.8,10);Ball(0,0,H*.62,w*.4,w*.4,H*.27,16);const m=3+Math.floor(r()*2);for(let i=0;i<m;i++){const a=i/m*6.28+r()*.8;Ball(Math.cos(a)*w*.24,Math.sin(a)*w*.24,H*(.62+r()*.15),w*.2,w*.2,H*.16,12)}};
const palm=(w,H)=>{const n=7;const R_=[];for(let i=0;i<=n;i++){const t=i/n;const cx=Math.sin(t*1.3)*w*.08,r=w*.035*(1-t*.35);R_.push(ring2(circ(cx,0,r,r,10),H*.82*t))}RG(R_,{sm:1});const top=[Math.sin(1.3)*w*.08,0,H*.82];Ball(top[0],0,top[2],w*.05,w*.05,w*.05,10);
  for(let i=0;i<9;i++){const a=i/9*6.28;const c=Math.cos(a),s=Math.sin(a);const L_=w*.48;const m=[top[0]+c*L_*.5,s*L_*.5,top[2]+w*.06],e=[top[0]+c*L_,s*L_,top[2]-w*.16];const wd=w*.07;Flat([[top[0],0,top[2]],[m[0]-s*wd,m[1]+c*wd,m[2]],e,[m[0]+s*wd,m[1]-c*wd,m[2]]],{fill:'#F3F4F2'})}};

/* ----- one model per library key: (w,h,o) → builds into SL ----- */
const K={
 sofa3:w=>sofa(w,3),sofa2:w=>sofa(w,2),arm:w=>sofa(w,1),
 sofaL:()=>{[[-127,-97],[122,-97],[122,-18],[-127,92],[-43,92]].forEach(([x,y])=>B(x,y,0,x+4,y+4,8));B(-130,-100,8,130,-82,80);B(-130,-82,8,-112,100,80);B(116,-82,8,130,-10,62);B(-112,-82,8,116,-10,30);B(-112,-10,8,-35,100,30);
   [[-112,-35],[-35,40],[40,116]].forEach(([a,b])=>B(a+.6,-82,30,b-.6,-11,44));[[-10,45],[45,99]].forEach(([a,b])=>B(-112,a+.6,30,-36,b-.6,44));
   Pr(rect(-112,-82,116,-66),44,rect(-112,-82,116,-72),78);Pr(rect(-112,-66,-96,99),44,rect(-112,-66,-102,99),78)},
 coffee:(w,h)=>{w=w||110;h=h||60;legs(-w/2,-h/2,w/2,h/2,36,4,3);B(-w/2,-h/2,36,w/2,h/2,42)},
 side:()=>{Cy(0,0,0,3,17);Cy(0,0,3,51,2.5,null,8);Cy(0,0,51,55,25)},
 tv:()=>{legs(-90,-22.5,90,22.5,8,4,4);B(-90,-22.5,8,90,22.5,50);decL([-30,22.5,8],[-30,22.5,50],[0,1,0]);decL([30,22.5,8],[30,22.5,50],[0,1,0]);B(-16,-12,50,16,-2,52);B(-3,-8,52,3,-4,64);B(-70,-6,62,70,-2,142,{fill:'#DADDDB'});decR('y',-66,66,66,138,-2,'#C9CDCB')},
 shelf:()=>K.shelfE(100,35,{h:200}),
 shelfE:(w,h,o)=>{w=w||120;const H=(o&&o.ih)||200,d=35/2;B(-w/2,-d,0,-w/2+2,d,H);B(w/2-2,-d,0,w/2,d,H);B(-w/2+2,-d,H-2,w/2-2,d,H);B(-w/2+2,-d,0,w/2-2,d,8);B(-w/2+2,-d,8,w/2-2,-d+1.5,H-2);const m=Math.max(1,Math.ceil(w/90));for(let i=1;i<m;i++){const X=-w/2+w*i/m;B(X-1,-d+1.5,8,X+1,d,H-2)}
   const n=Math.max(1,Math.round((H-10)/38));const r=rng(5);for(let i=1;i<n;i++){const z=8+(H-10)*i/n;B(-w/2+2,-d+1.5,z,w/2-2,d,z+2);if(i%2){let x=-w/2+5;while(x<w/2-20&&r()>.15){const bw=2+r()*3,bh=18+r()*10;B(x,-d+3,z+2,x+bw,d-6,z+2+bh);x+=bw+.4;if(r()<.12)x+=12}}}},
 plant:()=>{Cn(0,0,0,40,15,20,14);Ball(0,0,64,22,22,24,12);Ball(-13,6,86,14,14,16,10);Ball(12,-6,94,13,13,16,10)},
 table:(w,h)=>{w=w||180;h=h||90;legs(-w/2,-h/2,w/2,h/2,72,5,4);B(-w/2,-h/2,72,w/2,h/2,76)},
 tableR:w=>{w=w||110;Cy(0,0,0,5,w*.27,null,16);Cy(0,0,5,71,4,null,10);Cy(0,0,71,75,w/2,null,24)},
 dining6:(w,h)=>K.dining4(w||180,h||90),
 dining4:(w,h)=>{w=w||120;h=h||80;K.table(w,h);const n=Math.max(1,Math.floor((w+8)/60));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;put(at(chair),x,-h/2-23,0);put(at(chair),x,h/2+23,180)}},
 round4:w=>{w=w||110;K.tableR(w);const n=Math.max(2,Math.floor(Math.PI*w/62));for(let i=0;i<n;i++){const a=i/n*Math.PI*2-Math.PI/2;put(at(chair),Math.cos(a)*(w/2+23),Math.sin(a)*(w/2+23),a*180/Math.PI+90)}},
 chair:()=>chair(),stool:()=>stool(75),
 desk:w=>{w=w||140;B(-w/2,-35,0,-w/2+3,35,71);B(w/2-43,-35,0,w/2,35,71);decL([w/2-43,35,48],[w/2,35,48],[0,1,0]);decL([w/2-43,35,24],[w/2,35,24],[0,1,0]);B(-w/2+3,-35,40,w/2-43,-33,71);B(-w/2,-35,71,w/2,35,75)},
 ochair:()=>{for(let i=0;i<5;i++){put(at(()=>{B(0,-2,4,27,2,8);Cy(26,0,0,4,3,null,8)}),0,0,i*72+18)}Cy(0,0,8,42,2.5,null,8);B(-24,-22,42,24,24,50);B(-2,-28,46,2,-24,60);Pr(rect(-20,-28,20,-23),58,rect(-20,-32,20,-27),98);B(-27,-12,58,-24,14,62);B(24,-12,58,27,14,62)},
 bedK:(w,h)=>bed(w||193,h||203),bedQ:(w,h)=>bed(w||152,h||203),bedD:(w,h)=>bed(w||137,h||190),bedS:(w,h)=>bed(w||90,h||190),
 crib:()=>{[[-35,-65],[31,-65],[-35,61],[31,61]].forEach(([x,y])=>B(x,y,0,x+4,y+4,95));B(-31,-61,20,31,61,25);B(-31,-61,25,31,61,37);B(-35,-61,90,-31,61,95);B(31,-61,90,35,61,95);B(-31,-65,25,31,-61,95);B(-31,61,25,31,65,95);for(let y=-55;y<58;y+=11){B(-34,y,37,-32,y+2,90);B(32,y,37,34,y+2,90)}},
 night:()=>{B(-25,-20,0,25,20,55);decL([-25,20,38],[25,20,38],[0,1,0]);decC('y',0,46,2,20)},
 closet:w=>{w=w||180;B(-w/2,-30,0,w/2,30,240);const n=Math.max(2,Math.round(w/60));for(let i=1;i<n;i++){const x=-w/2+w*i/n;decL([x,30,0],[x,30,240],[0,1,0])}for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n+(i%2?-w/n*.35:w/n*.35);decL([x,30,100],[x,30,130],[0,1,0])}decL([-w/2,30,8],[w/2,30,8],[0,1,0])},
 dresser:()=>{legs(-60,-25,60,25,5,4,2);B(-60,-25,5,60,25,85);[58,31].forEach(z=>decL([-60,25,z],[60,25,z],[0,1,0]));[71,44,18].forEach(z=>{decC('y',-25,z,1.6,25);decC('y',25,z,1.6,25)})},
 fridge:()=>{legs(-45,-37.5,45,37.5,4,4,4);B(-45,-37.5,4,45,37.5,182);decL([-45,37.5,70],[45,37.5,70],[0,1,0]);decL([0,37.5,70],[0,37.5,182],[0,1,0]);decL([-5,37.5,120],[-5,37.5,170],[0,1,0]);decL([5,37.5,120],[5,37.5,170],[0,1,0]);decL([-20,37.5,62],[20,37.5,62],[0,1,0])},
 range:()=>{B(-38,-32.5,0,38,32.5,90);decR('y',-30,20,30,64,32.5);decL([-26,32.5,68],[26,32.5,68],[0,1,0]);[-24,-8,8,24].forEach(x=>decC('y',x,82,2.5,32.5));decL([-38,32.5,8],[38,32.5,8],[0,1,0]);[[-18,-14],[18,-14],[-18,14],[18,14]].forEach(([x,y])=>{decC('z',x,y,10,90.1);decC('z',x,y,4,90.1)});B(-38,-32.5,90,38,-29,98)},
 hood:()=>{B(-38,-25,155,38,25,160);Pr(rect(-38,-25,38,25),160,rect(-14,-25,14,-3),185);B(-14,-25,185,14,-3,240)},
 sink1:()=>{cabRun(60);decR('z',-23,-16,23,18,90.1,'#EEF0EE');decR('z',-19,-12,19,14,90.1);faucet(0,-21,90,9)},
 sink2:()=>{cabRun(90);decR('z',-41,-16,-3,18,90.1,'#EEF0EE');decR('z',3,-16,41,18,90.1,'#EEF0EE');faucet(0,-21,90,9)},
 dw:()=>{B(-30,-30,0,30,30,86);decL([-30,30,75],[30,30,75],[0,1,0]);decL([-18,30,70],[18,30,70],[0,1,0]);decL([-30,30,10],[30,30,10],[0,1,0]);B(-30,-30,86,30,31,90)},
 cab:w=>cabRun(w||180,1),
 island:()=>{B(-110,-50,0,110,20,10);B(-120,-50,10,120,25,90);[-60,0,60].forEach(x=>decL([x,25,10],[x,25,90],[0,1,0]));B(-120,-50,90,120,55,94);[-70,0,70].forEach(x=>put(at(()=>stool(75)),x,72,0))},
 micro:()=>{B(-25,-19,90,25,19,120);decR('y',-21,94,11,116,19,'#E4E7E5');decL([16,19,94],[16,19,116],[0,1,0])},
 wc:()=>{B(-20,-35,40,20,-17,78);B(-9,-17,0,9,-12,38);Rev(0,9,[[10,15,0],[15,21,22],[18,25,40]],16);Pr(circ(0,9,18,25,16),40,circ(0,9,18,25,16),43,{sm:1});decC('z',0,11,12,43.1,17)},
 wcw:()=>{B(-20,-27.5,24,20,-21.5,44);Rev(0,4,[[11,15,24],[17,23,41]],16);decC('z',0,6,11,41.1,15);B(-12,-27.5,100,12,-26.5,116);decL([-6,-26.5,108],[6,-26.5,108],[0,1,0])},
 bidet:()=>{Rev(0,2,[[9,14,0],[14,21,20],[17,26,40]],16);decC('z',0,4,11,40.1,17);faucet(0,-17,40,6)},
 urinal:()=>{const p=[[-18,-16],[-17,0],[-10,13],[0,16],[10,13],[17,0],[18,-16]];const sq=(k)=>p.map(q=>[q[0]*k,-16+(q[1]+16)*k]);RG([ring2(sq(.5),55),ring2(sq(1),72),ring2(sq(1),118)],{sm:0});Cy(0,-13,118,130,1.5,null,8)},
 basin:()=>{Cy(0,-12,44,66,2.2,null,8);Rev(0,3,[[8,6,64],[20,14,80]],16);B(-27.5,-22.5,80,27.5,22.5,86);decC('z',0,3,20,86.1,14,'#EEF0EE');faucet(0,-16,86,7);B(-25,-22.5,120,25,-21.5,190,{fill:'#EEF2F3'})},
 vanity:w=>{w=w||100;B(-w/2,-25,42,w/2,25,84);decL([0,25,42],[0,25,84],[0,1,0]);B(-w/2,-25,84,w/2,25,88);decC('z',0,4,22,88.1,15,'#EEF0EE');faucet(0,-18,88,7);B(-w/2+10,-25,115,w/2-10,-24,195,{fill:'#EEF2F3'})},
 shower:(w,h)=>{w=w||90;h=h||90;B(-w/2,-h/2,0,w/2,h/2,5);decC('z',0,0,4,5.1);B(-1,-h/2,203,1,-h/2+22,205);Cn(0,-h/2+24,196,203,8,3,12);B(-w/2,h/2-1,5,w/2-1,h/2,200,{fill:'rgba(205,226,233,.28)'});B(w/2-1,-h/2,5,w/2,h/2,200,{fill:'rgba(205,226,233,.28)'})},
 tub:()=>{B(-85,-37.5,0,85,37.5,56);const q=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;const c=Math.cos(a),s=Math.sin(a);q.push([Math.sign(c)*Math.min(78,Math.abs(c)*110),Math.sign(s)*Math.min(30,Math.abs(s)*44),56.1])}dec(q,[0,0,1],1,'#EEF0EE');faucet(-80,0,56,8)},
 washer:()=>{B(-30,-32.5,0,30,32.5,86);decL([-30,32.5,72],[30,32.5,72],[0,1,0]);decC('y',18,79,3,32.5);decR('y',-24,76,-10,82,32.5);decC('y',0,38,21,32.5);decC('y',0,38,15,32.5,null,'#E8EBEA')},
 dryer:()=>{K.washer()},
 pila:()=>{B(-24,-24,0,24,22,68);B(-30,-27.5,68,30,27.5,92);decR('z',-26,-23,0,23,92.1,'#EEF0EE');for(let y=-20;y<22;y+=5)decL([4,y,92.1],[26,y,92.1],[0,0,1]);faucet(-13,-25,92,10)},
 heater:()=>{[-18,18].forEach(x=>B(x-1,-1,22,x+1,1,30));Cy(0,0,30,150,25,null,18);Cy(-12,0,150,168,1.5,null,8);Cy(12,0,150,168,1.5,null,8)},
 split:()=>{B(-40,-12.5,224,40,12.5,252);decL([-34,12.5,230],[34,12.5,230],[0,1,0]);decL([-30,12.5,235],[30,12.5,235],[0,1,0])},
 cond:()=>{[-34,34].forEach(x=>B(x-3,-15,0,x+3,15,6));B(-40,-17.5,6,40,17.5,58);decC('y',-6,32,20,17.5);decC('y',-6,32,13,17.5);decC('y',-6,32,6,17.5);decR('y',22,14,36,50,17.5)},
 treeL:()=>tree(600,eH('treeL')||800,11),treeM:()=>tree(400,eH('treeM')||560,5),treeS:()=>tree(250,eH('treeS')||380,3),treeG:()=>tree(1200,eH('treeG')||1000,31,'G'),treeC:()=>tree(160,eH('treeC')||900,8,'C'),
 palm:()=>palm(320,eH('palm')||750),
 shrub:()=>{Ball(0,0,50,55,55,50,14);Ball(-30,20,40,30,30,35,10);Ball(28,-18,62,28,28,30,10)},
 bench:()=>{[-68,64].forEach(x=>{B(x,-20,0,x+4,20,42);B(x,-22.5,42,x+4,-19.5,77)});[-19.5,-6,8].forEach(y=>B(-75,y,42,75,y+10.5,45));B(-75,-22.5,62,75,-19.5,66);B(-75,-22.5,71,75,-19.5,75)},
 umb:()=>{for(let i=0;i<4;i++)put(at(chair),Math.cos(i*Math.PI/2)*72,Math.sin(i*Math.PI/2)*72,i*90+90);Cy(0,0,0,4,25);Cy(0,0,4,70,2.5,null,8);Cy(0,0,70,74,45,null,20);Cy(0,0,74,236,1.8,null,8);Rev(0,0,[[130,200],[62,230],[3,245]],16)},
 personP:()=>man(1),personW:()=>man(1,'f'),personK:()=>man(1,'w'),personS:()=>man(1,'s'),child:()=>man(.66),
 car:()=>{const ch=(x,y0,y1,c)=>[[-x+c,y0],[x-c,y0],[x,y0+c],[x,y1-c],[x-c,y1],[-x+c,y1],[-x,y1-c],[-x,y0+c]];[-150,150].forEach(y=>{CyX(-92,-80,y,32,32);CyX(80,92,y,32,32)});Pr(ch(80,-225,225,30),18,ch(80,-223,223,26),78,{});Pr(ch(78,-112,150,18),78,ch(64,-60,108,14),138,{fill:'#EEF1F2'})},
 bike:()=>{CyX(-2,2,55,34,33,18);CyX(-2,2,-55,34,33,18);Wire([[0,55,34],[0,12,34],[0,-24,70],[0,20,70],[0,12,34]]);Wire([[0,-24,70],[0,-55,34]]);Wire([[0,-24,70],[0,-20,86]]);Wire([[-28,-20,86],[28,-20,86]]);Wire([[0,20,70],[0,24,80]]);B(-5,16,80,5,32,83)},
 dl:()=>{Cy(0,0,255,260,6,null,12);decC('z',0,0,3.4,260.1)},
 spotA:()=>{Cy(0,0,258,260,7,null,12);Pr(circ(0,0,4,4,10),256,circ(4,4,5,5,10),244,{sm:1})},
 pend:()=>{Cy(0,0,268,270,6,null,10);Wire([[0,0,268],[0,0,200]]);Rev(0,0,[[22,170],[7,200]],16)},
 sconceU:()=>{B(-4,0,186,4,1,206);Cy(0,8,178,214,7,null,12)},sconceG:()=>{B(-5,0,176,5,2,190);Cy(0,5,182,184,1.5,null,6);Ball(0,15,168,11,11,11)},sconceL:()=>{B(-4,0,196,4,2,208);B(-9,4,162,9,22,190);Cn(0,13,190,197,13,4,4);B(-6,7,156,6,19,162)},sconceP:()=>{B(-4,0,204,4,3,212);Wire([[0,2,208],[0,16,226]]);CyX(-32,32,16,228,4)},sconceA:()=>{B(-5,0,144,5,3,160);Wire([[0,3,152],[10,18,160],[18,36,170]]);Rev(18,38,[[12,150],[7,170]],14)},sconce:()=>{const q=[];for(let i=0;i<=8;i++){const a=Math.PI*i/8;q.push([Math.cos(a)*12,Math.sin(a)*9])}Pr(q,172,q,198,{sm:1})},
 linL:w=>{w=w||120;B(-w/2,-3,256,w/2,3,260,{fill:'#F7F8F6'})},
 track:w=>{w=w||150;B(-w/2,-1.5,260,w/2,1.5,263);const n=Math.max(2,Math.round(w/50));for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;Wire([[x,0,260],[x,0,256]]);Cn(x,0,246,256,5,4,10)}},
 cove:w=>{w=w||200;B(-w/2,-1,248,w/2,1,250,{fill:'#F7F8F6'})},
 lampF:()=>{Cy(0,0,0,3,15,null,14);Cy(0,0,3,145,1.2,null,6);Rev(0,0,[[22,145],[15,178]],16)},
 lampT:()=>{Cy(0,0,75,78,9,null,12);Cy(0,0,78,104,1.5,null,6);Rev(0,0,[[17,104],[11,128]],16)},
 upl:()=>{Cy(0,0,0,2,8,null,12);decC('z',0,0,4.5,2.1)},
 bollard:()=>{B(-8,-8,0,8,8,80);[62,70].forEach(z=>decL([-8,8,z],[8,8,z],[0,1,0]))},
 post:()=>{Cy(0,0,0,4,12,null,12);Cy(0,0,4,320,3,null,8);Rev(0,0,[[15,320],[9,345]],12);Cy(0,0,345,349,6,null,10)}
};

/* ----- render the solids: rotate, cull back faces, sort, shade, outline ----- */
function render(a,fx){const c=Math.cos(a||0),s=Math.sin(a||0);xf(0,(x,y)=>{if(fx)x=-x;return [x*c-y*s,x*s+y*c]});
  const info=SL.map((S,i)=>{const pts=[];const seen=new Set();S.F.forEach(f=>f.forEach(p=>{if(!seen.has(p)){seen.add(p);pts.push(p)}}));if(S.wire)S.wire.forEach(p=>pts.push(p));const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];let cx=0,cy=0,cz=0;pts.forEach(p=>{for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],p[k]);mx[k]=Math.max(mx[k],p[k])}cx+=p[0];cy+=p[1];cz+=p[2]});const n=pts.length||1;cx/=n;cy/=n;cz/=n;
    let sx0=1e9,sx1=-1e9,sy0=1e9,sy1=-1e9;pts.forEach(p=>{const q=isoP(p[0],p[1],p[2]);sx0=Math.min(sx0,q[0]);sx1=Math.max(sx1,q[0]);sy0=Math.min(sy0,q[1]);sy1=Math.max(sy1,q[1])});return {S,i,mn,mx,c:[cx,cy,cz],d:cx+cy+cz,sb:[sx0,sx1,sy0,sy1]}});
  /* painter order: A before B when A lies wholly on the far side of B along some axis */
  const e=.01,N=info.length;const before=(A,B_)=>A.mx[0]<=B_.mn[0]+e||A.mx[1]<=B_.mn[1]+e||A.mx[2]<=B_.mn[2]+e;const ov=(A,B_)=>A.sb[0]<B_.sb[1]&&B_.sb[0]<A.sb[1]&&A.sb[2]<B_.sb[3]&&B_.sb[2]<A.sb[3];
  const indeg=new Array(N).fill(0),adj=info.map(()=>[]);for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const A=info[i],B_=info[j];if(!ov(A,B_))continue;const ab=before(A,B_),ba=before(B_,A);if(ab&&!ba){adj[i].push(j);indeg[j]++}else if(ba&&!ab){adj[j].push(i);indeg[i]++}else{if(A.d<=B_.d){adj[i].push(j);indeg[j]++}else{adj[j].push(i);indeg[i]++}}}
  const done=new Array(N).fill(0),ord=[];for(let it=0;it<N;it++){let b=-1;for(let i=0;i<N;i++)if(!done[i]&&indeg[i]===0&&(b<0||info[i].d<info[b].d))b=i;if(b<0){for(let i=0;i<N;i++)if(!done[i]&&(b<0||info[i].d<info[b].d))b=i}done[b]=1;ord.push(info[b]);adj[b].forEach(j=>indeg[j]--)}
  const out=[];const P2=p=>isoP(p[0],p[1],p[2]);const K_=p=>Math.round(p[0]*4)+','+Math.round(p[1]*4)+','+Math.round(p[2]*4);
  ord.forEach(I=>{const S=I.S;if(S.lw)out.push(['w',S.lw]);
    if(S.wire){const q=[];S.wire.forEach(p=>q.push(...P2(p)));out.push(['p',q,false]);if(S.lw)out.push(['w',1]);return}
    const E=new Map();const vis=[];S.F.forEach(f=>{let n=nrm(f);const L_=Math.hypot(...n);if(L_<1e-6)return;n=n.map(v=>v/L_);if(!S.ds){const fc=[0,0,0];f.forEach(p=>{fc[0]+=p[0];fc[1]+=p[1];fc[2]+=p[2]});const k=f.length;if((fc[0]/k-I.c[0])*n[0]+(fc[1]/k-I.c[1])*n[1]+(fc[2]/k-I.c[2])*n[2]<0)n=n.map(v=>-v)}
      const v=S.ds?1:n[0]+n[1]+n[2]>1e-3;if(S.ds&&n[0]+n[1]+n[2]<0)n=n.map(v=>-v);if(v)vis.push([f,n]);for(let i=0;i<f.length;i++){const p=f[i],q=f[(i+1)%f.length];const k1=K_(p),k2=K_(q);if(k1===k2)continue;const key=k1<k2?k1+'|'+k2:k2+'|'+k1;let r=E.get(key);if(!r){r={p,q,v:0,t:0,sm:1};E.set(key,r)}r.t++;if(v)r.v++;if(!f.sm)r.sm=0}});
    vis.forEach(([f,n])=>{let col=S.fill;if(!col){const g=Math.round(Math.max(214,Math.min(255,236+(n[1]-n[0])*10+n[2]*22)));col=n[2]>.92?'#FFFFFF':'rgb('+(g-1)+','+g+','+(g-2)+')'}const q=[];f.forEach(p=>q.push(...P2(p)));out.push(['pw',q,col])});
    E.forEach(r=>{if(!r.v)return;if(r.sm&&!S.ds&&!(r.v===1&&r.t>=2))return;out.push(['l',...P2(r.p),...P2(r.q)])});
    S.dec.forEach(d=>{const n=d.n;if(n[0]+n[1]+n[2]<=1e-3)return;const q=[];d.p.forEach(p=>q.push(...P2(p)));if(d.fill)out.push(['pw',q,d.fill]);out.push(['w',.6],['p',q,d.cl],['w',1])});if(S.lw)out.push(['w',1])});
  return out}
const CA=new Map();const ck=(k,o,w,h)=>k+'|'+w+'|'+h+'|'+JSON.stringify([o.a||0,o.fx||0,o.ih||0,o.p||0,o.sd||0,o.f||0,o.m||0]);
const cached=(id,fn)=>{let r=CA.get(id);if(r)return r;r=fn();if(CA.size>400)CA.clear();CA.set(id,r);return r};
function model(key,w,h,o){const f=K[key];if(!f)return null;o=o||{};return cached(ck(key,o,w,h),()=>{SL=[];f(w,h,o);return render(o.a,o.fx)})}
/* drawn polylines (sofa, kitchen run) as solids along each segment */
function sofaRun(o){const P_=o.p||[[0,0],[210,0]];if(P_.length<2)return [];SL=[];const sd=o.sd||1,D_=90,f=o.f||{};const n=P_.length;
  for(let i=0;i<n-1;i++){const A=P_[i],Bp=P_[i+1];const len=Math.hypot(Bp[0]-A[0],Bp[1]-A[1]);if(len<1)continue;const ux=(Bp[0]-A[0])/len,uy=(Bp[1]-A[1])/len,nx=-uy*sd,ny=ux*sd;const i0=SL.length;
    const t0=i>0?D_:0,t1=len;const cA=i===0&&f[i]!=='c',cB=i===n-2&&f[i]!=='c';const s0=t0+(cA?14:0),s1=t1-(cB?14:0);
    if(cA)B(0,0,8,14,D_,62);if(cB)B(len-14,0,8,len,D_,62);
    if(f[i]==='c'){B(s0,0,8,s1,D_,30);B(s0+.6,1,30,s1-.6,D_-1,44)}
    else{B(s0,0,8,s1,18,80);B(s0,18,8,s1,D_,30);const k=Math.max(1,Math.round((s1-s0)/68));for(let c=0;c<k;c++){const a=s0+(s1-s0)*c/k,b=s0+(s1-s0)*(c+1)/k;B(a+.6,18,30,b-.6,D_-1,44);Pr(rect(a+.6,18,b-.6,34),44,rect(a+.6,18,b-.6,28),78)}}
    xf(i0,(t,d)=>[A[0]+ux*t+nx*d,A[1]+uy*t+ny*d])}
  return render(o.a,o.fx)}
function kitRun(o){const P_=o.p||[[0,0],[180,0]];if(P_.length<2)return [];SL=[];const {mods}=kitMods(o);
  mods.forEach(m=>{const i0=SL.length;const a=m.a,b=m.b,w=b-a;B(a,3,0,b,60,10);B(a,0,10,b,57,86);const fr=57;
    if(m.k==='dw'){decL([a,fr,75],[b,fr,75],[0,1,0]);decL([a+w*.2,fr,70],[b-w*.2,fr,70],[0,1,0])}else{decL([a+w/2,fr,10],[a+w/2,fr,86],[0,1,0]);decL([a+w/2-8,fr,78],[a+w/2-2,fr,78],[0,1,0]);decL([a+w/2+2,fr,78],[a+w/2+8,fr,78],[0,1,0])}
    B(a,0,86,b,61,90);const cx=(a+b)/2;
    if(m.k==='sink'){decR('z',cx-Math.min(23,w/2-4),15,cx+Math.min(23,w/2-4),47,90.1,'#EEF0EE');faucet(cx,8,90,9)}
    else if(m.k==='range'){[[-14,18],[14,18],[-14,42],[14,42]].forEach(([x,y])=>{decC('z',cx+x,y,9,90.1);decC('z',cx+x,y,3.5,90.1)})}
    xf(i0,(t,d)=>[m.A[0]+m.ux*t+m.nx*d,m.A[1]+m.uy*t+m.ny*d])});
  return render(o.a,o.fx)}
return {K,model,sofaRun:o=>cached(ck('_sofa',o,0,0),()=>sofaRun(o)),kitRun:o=>cached(ck('_kit',o,0,0),()=>kitRun(o)),has:k=>!!K[k]&&!(SYM[k]&&(SYM[k].veg||/^(person|child)/.test(k)))}})();

const PARAM={_iw:{n:['Wall (isometric)','Pared isométrica'],f:isoWallPar},_wall:{n:['Wall (draw it)','Pared (dibújala)'],f:wallPar},_sofa:{n:['Sofa (draw it)','Sofá paramétrico'],f:sofaPar},_kit:{n:['Kitchen run (draw it)','Cocina paramétrica'],f:kitPar},_floor:{n:['Floor level','Nivel de piso'],f:floorPar}};

/* ---------- draw one symbol ----------
 o: {k: px per cm, x,y center (px), a rotation (rad), fx mirror, w,h (cm, resizable), lw px, ov px, col, seed, t progress} */
function prims(key,view,w,h,o){if(view==='i'&&(key==='_sofa'||key==='_kit'))return key==='_sofa'?M3.sofaRun(o||{}):M3.kitRun(o||{});if(PARAM[key])return PARAM[key].f(o||{});const s=SYM[key];if(!s)return [];const W_=w||s.w,H_=h||(view==='e'?(s.eh||0):s.h);if(view==='i')return s.rf?roofI(W_,H_,o||{}):M3.has(key)&&!(o&&o.fu)?M3.model(key,W_,H_,o||{}):isoFurn(key,w,h,o);if(s.rf)return view==='e'?roofE(W_,(o&&o.h)||H_,o||{}):roofP(W_,H_,o||{});if(view==='e'){if(!s.e)return [];const r_=s.st||s.sh?s.e(W_,H_||s.eh||0,{...(o||{}),key}):s.e(W_,H_||s.eh||0);return o&&o.sl!=null&&s.sill!=null&&o.sl!==s.sill?tr(r_,0,s.sill-o.sl,0):r_}if(o&&o.cl&&s.pc)return s.pc(W_,H_);return s.st||s.sh?s.p(W_,H_,{...(o||{}),key}):s.p(W_,H_)}
function draw(x,key,view,o){const pr=prims(key,view,o.w,o.h,o);const k=o.k||1;x.save();x.translate(o.x||0,o.y||0);if(view!=='i'&&key!=='_iw'){if(o.a)x.rotate(o.a);if(o.fx)x.scale(-1,1)}x.scale(k,k);x.strokeStyle=o.col||'#1D1F1E';
  const m3_=view==='i'&&(M3.has(key)||key==='_sofa'||key==='_kit');sk(x,pr,{lw:(o.lw||1.5)/k,ov:(o.ov==null?(o.lw||1.5)*(m3_?1.4:3.2):o.ov)/k,j:(o.lw||1.5)*.7/k,seed:o.seed||1,t:o.t});x.restore()}
function box(key,view,w,h,o){return bbox(prims(key,view,w,h,o))}

/* ---------- textures ----------
 a: area (clip), p: along a stroke. u = px per cm. All return nothing; they stroke with current strokeStyle / lineWidth. */
const TEX={
 brick:{n:['Brick','Ladrillo'],v:'e',a:(x,b,u,r,ln)=>{const H=7.5*u,Wb=24*u;let row=0;for(let y=b[1];y<b[1]+b[3]+H;y+=H,row++){ln(b[0],y,b[0]+b[2],y);const off=row%2?Wb/2:0;for(let X=b[0]-off;X<b[0]+b[2];X+=Wb)ln(X,y,X,y+H,1)}}},
 block:{n:['Concrete block','Block de concreto'],v:'e',a:(x,b,u,r,ln)=>{const H=20*u,Wb=40*u;let row=0;for(let y=b[1];y<b[1]+b[3]+H;y+=H,row++){ln(b[0],y,b[0]+b[2],y);const off=row%2?Wb/2:0;for(let X=b[0]-off;X<b[0]+b[2];X+=Wb)ln(X,y,X,y+H,1)}}},
 stone:{n:['Stone wall','Piedra'],v:'pe',a:(x,b,u,r,ln,poly)=>{const s=30*u;for(let y=b[1]-s;y<b[1]+b[3]+s;y+=s*.78)for(let X=b[0]-s+(Math.round(y/s)%2)*s*.5;X<b[0]+b[2]+s;X+=s*(.85+r()*.3)){const cx=X+(r()-.5)*s*.15,cy=y+(r()-.5)*s*.12;const rx=s*(.46+r()*.06),ry=s*(.36+r()*.05);const n=5+Math.floor(r()*3);const q=[];const a0=r()*6.28;for(let i=0;i<n;i++){const a=a0+i/n*6.28+(r()-.5)*.5;q.push([cx+Math.cos(a)*rx*(.82+r()*.2),cy+Math.sin(a)*ry*(.82+r()*.2)])}for(let i=0;i<n;i++)ln(q[i][0],q[i][1],q[(i+1)%n][0],q[(i+1)%n][1],1)}}},
 gravel:{n:['Gravel','Grava'],v:'p',a:(x,b,u,r,ln,poly,dot)=>{const s=5*u;const n=b[2]*b[3]/(s*s)*1.1;for(let i=0;i<n;i++){const cx=b[0]+r()*b[2],cy=b[1]+r()*b[3];const rr=s*(.18+r()*.3);if(r()<.6)dot(cx,cy,rr*.35);else{const pts=[];const m=5;for(let j=0;j<m;j++){const a=j/m*6.28+r();pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.8])}poly(pts)}}}},
 sand:{n:['Sand','Arena'],v:'pe',a:(x,b,u,r,ln,poly,dot)=>{const s=3*u;const n=b[2]*b[3]/(s*s)*.6;for(let i=0;i<n;i++)dot(b[0]+r()*b[2],b[1]+r()*b[3],Math.max(.5,s*.08))}},
 grassP:{n:['Grass (plan)','Pasto en planta'],v:'p',a:(x,b,u,r,ln)=>{const s=14*u;for(let y=b[1];y<b[1]+b[3]+s;y+=s*.7)for(let X=b[0]+(Math.round(y/s)%2)*s*.5;X<b[0]+b[2]+s;X+=s){const cx=X+(r()-.5)*s*.6,cy=y+(r()-.5)*s*.5;const n=3+Math.floor(r()*3);for(let i=0;i<n;i++){const a=-Math.PI/2+(i-(n-1)/2)*.45+(r()-.5)*.2;const L_=s*(.22+r()*.12);ln(cx,cy,cx+Math.cos(a)*L_,cy+Math.sin(a)*L_,1)}}}},
 grassE:{n:['Grass (elevation)','Pasto en elevación'],v:'e',a:(x,b,u,r,ln)=>{const s=6*u;for(let y=b[1]+s*2;y<b[1]+b[3]+s*2;y+=s*2.4)for(let X=b[0];X<b[0]+b[2];X+=s*(.35+r()*.5)){const h=s*(1.2+r()*1.3);const lean=(r()-.5)*s*.9;ln(X,y,X+lean,y-h,1)}},p:(x,pts,u,r,ln)=>{const s=6*u;walk(pts,s*.45,(px,py,nx,ny)=>{const h=s*(1.3+r()*1.6);const lean=(r()-.5)*s;ln(px,py,px+nx*h+(-ny)*lean,py+ny*h+nx*lean,1)})}},
 zinc:{n:['Corrugated roof','Lámina de zinc'],v:'e',a:(x,b,u,r,ln)=>{const s=7.6*u;let i=0;for(let X=b[0];X<b[0]+b[2];X+=s,i++){ln(X,b[1],X,b[1]+b[3],1);if(i%4===0)ln(X+s*.25,b[1],X+s*.25,b[1]+b[3],1)}}},
 tile:{n:['Clay roof tile','Teja'],v:'e',a:(x,b,u,r,ln,poly,dot,arc)=>{const H=12*u,Wt=20*u;let row=0;for(let y=b[1]+H;y<b[1]+b[3]+H;y+=H,row++){const off=row%2?Wt/2:0;for(let X=b[0]-off;X<b[0]+b[2]+Wt;X+=Wt)arc(X+Wt/2,y-H*.35,Wt/2,0,Math.PI)}}},
 siding:{n:['Wood siding','Madera (forro)'],v:'e',a:(x,b,u,r,ln)=>{const H=15*u;for(let y=b[1];y<b[1]+b[3]+H;y+=H){ln(b[0],y,b[0]+b[2],y);for(let X=b[0]+r()*240*u;X<b[0]+b[2];X+=(200+r()*160)*u)ln(X,y,X,y+H,1);for(let k=0;k<b[2]/(60*u);k++){const gx=b[0]+r()*b[2],gy=y+H*(.3+r()*.4);ln(gx,gy,gx+(12+r()*20)*u,gy+(r()-.5)*u,1)}}}},
 deck:{n:['Wood floor (plan)','Piso de madera'],v:'p',a:(x,b,u,r,ln)=>{const H=14*u,Lp=120*u;let row=0;for(let y=b[1];y<b[1]+b[3]+H;y+=H,row++){ln(b[0],y,b[0]+b[2],y);const off=(row*37%7)/7*Lp;for(let X=b[0]-off;X<b[0]+b[2];X+=Lp)ln(X,y,X,y+H,1)}}},
 tiles:{n:['Floor tiles 60×60','Cerámica 60×60'],v:'p',a:(x,b,u,r,ln)=>{const s=60*u;for(let y=b[1];y<b[1]+b[3]+s;y+=s)ln(b[0],y,b[0]+b[2],y);for(let X=b[0];X<b[0]+b[2]+s;X+=s)ln(X,b[1],X,b[1]+b[3])}},
 conc:{n:['Concrete','Concreto'],v:'pe',a:(x,b,u,r,ln,poly,dot)=>{const s=12*u;const n=b[2]*b[3]/(s*s)*1.3;for(let i=0;i<n;i++){const cx=b[0]+r()*b[2],cy=b[1]+r()*b[3];if(r()<.55)dot(cx,cy,Math.max(.6,s*.05));else{const rr=s*(.12+r()*.12),a=r()*6.28;poly([[cx+Math.cos(a)*rr,cy+Math.sin(a)*rr],[cx+Math.cos(a+2.1)*rr,cy+Math.sin(a+2.1)*rr],[cx+Math.cos(a+4.2)*rr,cy+Math.sin(a+4.2)*rr]])}}}},
 earth:{n:['Earth (section)','Tierra (corte)'],v:'e',a:(x,b,u,r,ln)=>{const s=14*u;for(let y=b[1];y<b[1]+b[3]+s;y+=s)for(let X=b[0]+(Math.round(y/s)%2)*s*.5;X<b[0]+b[2]+s;X+=s){for(let i=0;i<3;i++){const o=i*s*.14;ln(X+o,y+o*.2,X+o+s*.32,y+o*.2-s*.32,1)}}}},
 water:{n:['Water','Agua'],v:'pe',a:(x,b,u,r,ln,poly,dot,arc,wave)=>{const s=30*u;for(let y=b[1]+s*.3;y<b[1]+b[3];y+=s*.45)for(let X=b[0]+(r()-.2)*s;X<b[0]+b[2];X+=s*(1.2+r()*.8))wave(X,y,s*(.5+r()*.4),s*.08)}},
 insul:{n:['Insulation','Aislante'],v:'e',a:(x,b,u,r,ln,poly,dot,arc,wave,loopy)=>{const s=10*u;for(let y=b[1]+s/2;y<b[1]+b[3];y+=s*1.1)loopy(b[0],y,b[2],s)}},
 /* along a stroke */
 path:{n:['Stepping-stone path','Camino de piedras'],v:'p',o:1,p:(x,pts,u,r,ln,poly)=>{const s=50*u;let side=1;walk(pts,s*.95,(px,py,nx,ny,tx,ty)=>{side=-side;const cx=px+nx*side*s*.12,cy=py+ny*side*s*.12;const rx=s*(.4+r()*.06),ry=s*(.3+r()*.05);const n=7;const q=[];const a0=r()*6.28;for(let i=0;i<n;i++){const a=a0+i/n*6.28;const ex=Math.cos(a)*rx*(.85+r()*.2),ey=Math.sin(a)*ry*(.85+r()*.2);q.push([cx+ex*tx+ey*nx,cy+ex*ty+ey*ny])}poly(q)})}},
 edgeG:{n:['Grass edge','Borde de pasto'],v:'e',o:1,p:(x,pts,u,r,ln)=>{const s=6*u;walk(pts,s*.4,(px,py,nx,ny)=>{const h=s*(1.2+r()*1.8);const lean=(r()-.5)*s*1.1;ln(px,py,px+nx*h-ny*lean,py+ny*h+nx*lean,1)})}},
 hedge:{n:['Hedge (plan)','Seto en planta'],v:'p',o:1,p:(x,pts,u,r,ln,poly,dot,arc,wave,loopy,bump)=>{const s=70*u;const st=s*.38;[1,-1].forEach(sd=>{const E=[];walk(pts,st,(px,py,nx,ny)=>E.push([px+nx*sd*s/2,py+ny*sd*s/2,nx*sd,ny*sd]),true);for(let i=0;i<E.length-1;i++){const a=E[i],c=E[i+1];const h=st*(.45+r()*.25);bump(a[0],a[1],(a[0]+c[0])/2+a[2]*h,(a[1]+c[1])/2+a[3]*h,c[0],c[1])}});x.save();x.lineWidth*=.6;walk(pts,st*1.3,(px,py,nx,ny)=>{const o=(r()-.5)*s*.5;ln(px+nx*o,py+ny*o,px+nx*o+(r()-.5)*st*.6,py+ny*o+(r()-.5)*st*.6,1)});x.restore()}},
 fence:{n:['Fence (elevation)','Cerca en elevación'],v:'e',o:1,p:(x,pts,u,r,ln)=>{const s=200*u,H=120*u;walk(pts,s,(px,py)=>ln(px,py,px,py-H),true);const up=(k)=>pts.map(p=>[p[0],p[1]-k]);polyl(up(H*.85),ln);polyl(up(H*.4),ln)}},
 treesRow:{n:['Row of trees (plan)','Hilera de árboles'],v:'p',o:1,p:(x,pts,u,r,ln,poly,dot)=>{const s=500*u;walk(pts,s,(px,py)=>{const rr=s*.4;const n=44;const q=[];for(let i=0;i<n;i++){const a=i/n*6.28;const lobe=Math.abs(Math.sin(a*5.5));const k=.88+.12*lobe;q.push([px+Math.cos(a)*rr*k,py+Math.sin(a)*rr*k])}poly(q);dot(px,py,Math.max(1,rr*.05))},true)}},
};
function polyl(p,ln){for(let i=0;i<p.length-1;i++)ln(p[i][0],p[i][1],p[i+1][0],p[i+1][1],1)}
/* walk along a polyline every `step` px: cb(x,y,nx,ny,tx,ty) with the left normal (pointing up for a left-to-right stroke) */
function walk(pts,step,cb,ends){let acc=ends?step:step*.5;for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];const dx=b[0]-a[0],dy=b[1]-a[1],L_=Math.hypot(dx,dy);if(L_<1e-6)continue;const tx=dx/L_,ty=dy/L_;let nx=ty,ny=-tx;if(ny>0||(ny===0&&nx<0)){nx=-nx;ny=-ny}
    let d=step-acc;while(d<=L_){cb(a[0]+tx*d,a[1]+ty*d,nx,ny,tx,ty);d+=step}acc=L_-(d-step)}
  if(ends&&pts.length>1){const a=pts[pts.length-2],b=pts[pts.length-1];const dx=b[0]-a[0],dy=b[1]-a[1],L_=Math.hypot(dx,dy)||1;let nx=dy/L_,ny=-dx/L_;if(ny>0){nx=-nx;ny=-ny}if(acc>step*.3)cb(b[0],b[1],nx,ny,dx/L_,dy/L_)}}
/* tex(ctx, key, clip Path2D|null, box [x,y,w,h] or points (path mode), o {u px/cm, lw, seed, col, ov}) */
function tex(x,key,clip,area,o){const T=TEX[key];if(!T)return;const r=rng(o.seed||3);const lw=o.lw||1.2;x.save();x.strokeStyle=o.col||'#1D1F1E';x.fillStyle=o.col||'#1D1F1E';x.lineWidth=lw;x.lineCap='round';x.lineJoin='round';
  const ov=o.ov==null?lw*2.4:o.ov;
  const ln=(a,b,c,d,soft)=>{let dx=c-a,dy=d-b;const L_=Math.hypot(dx,dy);if(L_<.3)return;const ux=dx/L_,uy=dy/L_;const sh=(r()-.5)*lw*3.2*HAND;a+=-uy*sh;c+=-uy*sh;b+=ux*sh;d+=ux*sh;const e=soft?0:Math.min(ov,L_*.2)*(.3+r()*.9)*HAND*2;const j=lw*.35*HAND*2;x.beginPath();x.moveTo(a-ux*e+(r()-.5)*j,b-uy*e+(r()-.5)*j);const mx=(a+c)/2+(r()-.5)*j*1.6,my=(b+d)/2+(r()-.5)*j*1.6;x.quadraticCurveTo(mx,my,c+ux*e+(r()-.5)*j,d+uy*e+(r()-.5)*j);x.stroke()};
  const poly=(q,smooth)=>{if(q.length<3)return;x.beginPath();const n=q.length;const m=(i)=>[(q[i%n][0]+q[(i+1)%n][0])/2,(q[i%n][1]+q[(i+1)%n][1])/2];const s0=m(0);x.moveTo(s0[0],s0[1]);for(let i=1;i<=n;i++){const c=q[i%n],e=m(i);x.quadraticCurveTo(c[0],c[1],e[0],e[1])}const s1=m(1);x.quadraticCurveTo(q[1][0],q[1][1],(s1[0]*.3+s0[0]*.7),(s1[1]*.3+s0[1]*.7));x.stroke()};
  const dot=(cx,cy,rr)=>{x.beginPath();x.arc(cx,cy,Math.max(.4,rr),0,7);x.fill()};
  const arc=(cx,cy,rr,a0,a1)=>{x.beginPath();x.arc(cx,cy,rr,a0,a1);x.stroke()};
  const wave=(cx,cy,w,h)=>{x.beginPath();x.moveTo(cx,cy);x.bezierCurveTo(cx+w*.25,cy-h,cx+w*.25,cy-h,cx+w*.5,cy);x.bezierCurveTo(cx+w*.75,cy+h,cx+w*.75,cy+h,cx+w,cy);x.stroke()};
  const bump=(a,b,c,d,e,f)=>{x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(c,d,e,f);x.stroke()};
  const loopy=(x0,cy,w,s)=>{x.beginPath();x.moveTo(x0,cy);for(let X=0;X<=w;X+=s*.5){const k=Math.round(X/(s*.5))%2?1:-1;x.quadraticCurveTo(x0+X+s*.25,cy+k*s*.55,x0+X+s*.5,cy)}x.stroke()};
  if(T.o){T.p(x,area,o.u,r,ln,poly,dot,arc,wave,loopy,bump)}
  else{if(clip)x.clip(clip);T.a(x,area,o.u,r,ln,poly,dot,arc,wave,loopy)}
  x.restore()}
/* plant brushes (along the stroke): vine, grass, flowers, bush line */
Object.assign(TEX,{
 vineB:{n:['Vine brush','Pincel de enredadera'],v:'e',o:1,p:(x,pts,u,r,ln,poly,dot,arc,wave,loopy,bump)=>{const s=9*u;let i=0;const P_=[];walk(pts,s*.8,(px,py,nx,ny,tx,ty)=>{const w=Math.sin(i*.9)*s*.35;P_.push([px+nx*w,py+ny*w,nx,ny,tx,ty]);i++});
   for(let k=0;k<P_.length-1;k++){const a=P_[k],b=P_[k+1];bump(a[0],a[1],(a[0]+b[0])/2+a[2]*s*.15,(a[1]+b[1])/2+a[3]*s*.15,b[0],b[1])}
   P_.forEach((a,k)=>{if(k%2)return;const sd=(k/2)%2?1:-1;const L_=s*(1.1+r()*.7),wd=s*.45;const ax=a[2]*sd*.8+a[4]*.6,ay=a[3]*sd*.8+a[5]*.6;const al=Math.hypot(ax,ay)||1;const c=ax/al,sn=ay/al,nx=-sn,ny=c;const X0=a[0],Y0=a[1];const q=[[X0,Y0],[X0+c*L_*.4+nx*wd,Y0+sn*L_*.4+ny*wd],[X0+c*L_,Y0+sn*L_],[X0+c*L_*.4-nx*wd,Y0+sn*L_*.4-ny*wd]];poly(q);ln(X0,Y0,X0+c*L_*.8,Y0+sn*L_*.8,1);
     if(r()<.18){x.beginPath();x.moveTo(X0,Y0);x.quadraticCurveTo(X0-a[2]*sd*s,Y0-a[3]*sd*s,X0-a[2]*sd*s*.6+a[4]*s*.5,Y0-a[3]*sd*s*.6+a[5]*s*.5);x.stroke();arc(X0-a[2]*sd*s*.6+a[4]*s*.5,Y0-a[3]*sd*s*.6+a[5]*s*.5,s*.18,0,4.5)}})}},
 grassB:{n:['Grass brush','Pincel de pasto'],v:'e',o:1,p:(x,pts,u,r,ln)=>{const s=7*u;walk(pts,s*.45,(px,py,nx,ny)=>{const n=2+Math.floor(r()*2);for(let j=0;j<n;j++){const h=s*(1.6+r()*2.4);const lean=(r()-.5)*s*1.6;ln(px+(r()-.5)*s*.4,py,px+nx*h-ny*lean,py+ny*h+nx*lean,1)}})}},
 flowerB:{n:['Flower brush','Pincel de flores'],v:'e',o:1,p:(x,pts,u,r,ln,poly,dot,arc)=>{const s=8*u;walk(pts,s*.9,(px,py,nx,ny)=>{const h=s*(2+r()*3);const lean=(r()-.5)*s;const tx_=px+nx*h-ny*lean,ty_=py+ny*h+nx*lean;ln(px,py,tx_,ty_,1);if(r()<.7){for(let k=0;k<5;k++){const a=k/5*6.28;arc(tx_+Math.cos(a)*s*.32,ty_+Math.sin(a)*s*.32,s*.22,0,6.3)}dot(tx_,ty_,s*.12)}else{ln(tx_,ty_,tx_-s*.5,ty_-s*.3,1);ln(tx_,ty_,tx_+s*.5,ty_-s*.4,1)}})}},
 bushB:{n:['Bush brush','Pincel de arbustos'],v:'e',o:1,p:(x,pts,u,r,ln,poly,dot,arc,wave,loopy,bump)=>{const s=40*u;const E=[];walk(pts,s*.42,(px,py,nx,ny)=>E.push([px,py,nx,ny]),true);for(let i=0;i<E.length-1;i++){const a=E[i],c=E[i+1];const h=s*(.8+r()*.5);bump(a[0]+a[2]*h*.6,a[1]+a[3]*h*.6,(a[0]+c[0])/2+a[2]*h*1.05,(a[1]+c[1])/2+a[3]*h*1.05,c[0]+c[2]*h*.6,c[1]+c[3]*h*.6);x.save();x.lineWidth*=.55;for(let k=0;k<4;k++){const t=r();const bx=a[0]+(c[0]-a[0])*t,by=a[1]+(c[1]-a[1])*t;const y0=h*(.05+r()*.3);ln(bx+a[2]*y0,by+a[3]*y0,bx+a[2]*(y0+h*.25),by+a[3]*(y0+h*.25),1)}x.restore()}}}
});
/* register: people get the new look, trees/plants move to their own Vegetation category */
CAT.splice(CAT.findIndex(c=>c[0]==='ext')+1,0,['veg',['Vegetation','Vegetación']]);
Object.assign(SYM.personP,{e:()=>manE()});Object.assign(SYM.personW,{e:()=>womanE()});Object.assign(SYM.personK,{e:()=>walkE()});Object.assign(SYM.personS,{e:()=>sitE()});Object.assign(SYM.child,{e:()=>childE()});
SYM.personC={n:['Couple','Pareja'],c:'per',sp:['sala','com','ext'],w:80,h:32,p:()=>[...scl(personP(),.9,-16,0),...scl(personP(),.85,16,2)],e:()=>coupleE()};
SYM.personD={n:['Person with dog','Persona con perro'],c:'per',sp:['ext'],w:120,h:40,p:()=>[...personP(),W(.6),S([20,0,40,4,58,2],0),W(1),E(74,2,16,7),C(91,1,4)],e:()=>dogWalkE()};
const VT=[['treeL',600,800,11,'round',['Tree, scribble crown','Árbol de copa rayada']],['treeM',400,560,5,'tall',['Tree, tall crown','Árbol de copa alta']],['treeS',250,380,3,'two',['Tree, two crowns','Árbol de dos copas']],['treeG',1200,1000,31,'umb',['Wide tree (guanacaste)','Árbol ancho (guanacaste)']],['treeC',160,900,8,'col',['Columnar tree','Árbol columnar']],['treeB',220,420,14,'ball',['Ball tree','Árbol de bola']],['treeK',260,460,16,'clu',['Tree of balls','Árbol de bolitas']],['banana',260,320,17,'ban',['Banana / heliconia','Banano / heliconia']]];
VT.forEach(([k,w,h,sd,kind,n])=>{SYM[k]={...(SYM[k]||{}),n:SYM[k]&&k!=='treeL'&&k!=='treeM'&&k!=='treeS'?SYM[k].n:n,c:'veg',sp:['ext'],w,h:w,p:()=>vTreeP(w,sd,kind),e:()=>vTreeE(w,h,sd,kind),iso:()=>vTreeI(w,h,sd,kind),veg:1}});
SYM.treeL.n=['Large tree','Árbol grande'];SYM.treeM.n=['Medium tree','Árbol mediano'];SYM.treeS.n=['Small tree, two crowns','Árbol pequeño de dos copas'];
Object.assign(SYM.shrub,{c:'veg',p:()=>bushP(120,9),e:()=>bushE(130,100,9),veg:1});Object.assign(SYM.palm,{c:'veg',veg:1});
SYM.grass={n:['Ornamental grass','Zacate ornamental'],c:'veg',sp:['ext'],w:80,h:80,p:()=>grassP(80,4),e:()=>grassE(80,90,4),veg:1};
[['plant','leaf',['Potted plant','Planta en maceta']],['potM','mon',['Monstera','Costilla de Adán']],['potS','san',['Snake plant','Lengua de suegra']],['potF','fic',['Fiddle-leaf fig','Ficus lira']],['potA','are',['Areca palm in pot','Palmera areca en maceta']],['potN','fern',['Fern','Helecho']],['potC','cac',['Cactus','Cactus']],['potH','hng',['Hanging plant','Planta colgante']]].forEach(([k,kind,n],i)=>{const d=kind==='are'?90:kind==='hng'?50:60;SYM[k]={...(SYM[k]||{}),n,c:'veg',sp:['sala','dor','ofi','ban','ext','com'],w:d,h:d,p:()=>potPlantP(d,kind,40+i),e:()=>potPlantE(kind,40+i),veg:1}});
SYM.vineW={n:['Vine on a wall (stretch)','Enredadera en pared (estírala)'],c:'veg',sp:['ext','sala'],w:200,h:12,eh:240,rs:'wh',p:(w)=>vineP(w),e:(w,h)=>vineE(w,h||240,23),veg:1};
/* a drawn shape kept as an object: unit points o.u stretched to w × h (cm), closed; smooth when o.cv */
const shpP=(w,h,o)=>{const u=(o&&o.u)||[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];return [[o&&o.cv?'s':'p',u.flatMap(q=>[q[0]*w,q[1]*h]),true]]};
/* parametric curtain: two panels on a rod, folds as a wave; o.cop 0 closed … 1 open (gathered at the sides), o.ch height in iso */
function curtGeo(w,H,op){const G=[];const pw=Math.max(14,(w/2)*(1-.8*op));const yR=9;G.push({l:[[-w/2-10,yR,H+4],[w/2+10,yR,H+4]],rod:1});
  [[-w/2,-w/2+pw,1],[w/2-pw,w/2,-1]].forEach(([x0,x1,sd])=>{const fw=op>.5?7:op>.2?11:16;const wav=x=>9+4.2*Math.sin(2*Math.PI*(x-x0)/fw);const n=Math.max(6,Math.round((x1-x0)/2.5));const hem=[],top=[];for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;const fl=(x-(sd>0?x0:x1))*.06*op;hem.push([x+fl*0,wav(x),2+1.6*Math.sin(i*1.3)]);top.push([x,wav(x),H])}G.push({l:hem},{l:top});
    const tb=op>.25?H*.42:null;for(let c=0;c<=Math.floor((x1-x0)/(fw/2));c++){const x=x0+c*fw/2+fw/4;if(x>x1)break;const y=wav(x);if(tb){const pinch=(sd>0?x0:x1);const xm=x+(pinch+sd*(x1-x0)*.25-x)*.55;G.push({l:[[x,y,H],[xm,y,tb],[x+(x-pinch)*.12,y,2]]})}else G.push({l:[[x,y,H],[x+(c%2?.8:-.8),y,H*.5],[x+(x-(x0+x1)/2)*.03,y,2]]})}
    G.push({l:[[x0,wav(x0),H],[x0,wav(x0),2]]},{l:[[x1,wav(x1),H],[x1,wav(x1),2]]});if(tb){const xa=sd>0?x0:x1,xb=xa+sd*(x1-x0)*.7;G.push({l:[[xa,yR+6,tb+3],[(xa+xb)/2,yR+9,tb-2],[xb,yR+6,tb]],tie:1})}});return G}
function curtPrims(G,map){const o=[];G.forEach(g=>{const q=g.l.map(p=>map(...p));if(g.rod)o.push(W(1.2),L(...q[0],...q[1]),W(1),C(...q[0],2.2),C(...q[1],2.2));else{if(g.tie)o.push(W(.7));o.push(S(q.flat(),0));if(g.tie)o.push(W(1))}});return o}
const curtP=(w,h,o)=>{const G=curtGeo(w,240,(o&&o.cop)||0);const out=[W(.6),L(-w/2-10,2,w/2+10,2),W(1)];G.forEach(g=>{if(g.rod){out.push(L(-w/2-10,9,w/2+10,9));return}if(g.l.length>3&&Math.abs(g.l[0][2]-g.l[1][2])<4&&g.l[0][2]<10)out.push(S(g.l.flatMap(p=>[p[0],p[1]]),0))});return out};
const curtE=(w,h,o)=>curtPrims(curtGeo(w,h||240,(o&&o.cop)||0),(x,y,z)=>[x,-z]);
const curtI=(w,h,o)=>{const a=(o&&o.a)||0,c=Math.cos(a),s=Math.sin(a),fx=o&&o.fx;return curtPrims(curtGeo(w,(o&&o.ch)||240,(o&&o.cop)||0),(x,y,z)=>{if(fx)x=-x;return isoP(x*c-y*s,x*s+y*c,z)})};
/* wall lights (apliques): back on the wall at local y=0, out toward +y */
const scU={p:()=>[L(-10,0,10,0),C(0,8,7),W(.5),C(0,8,3.5),W(1)],e:()=>[R(-7,-212,14,34),W(.5),L(-7,-205,7,-205),L(-7,-185,7,-185),DS(1),L(-4,-212,-10,-240),L(4,-212,10,-240),L(-4,-178,-10,-150),L(4,-178,10,-150),DS(0),W(1)]};
const scG={p:()=>[L(-8,0,8,0),L(0,0,0,6),C(0,15,10),W(.5),C(0,15,4),W(1)],e:()=>[R(-5,-190,10,14),L(0,-183,0,-178),C(0,-168,11),W(.5),A(0,-168,7,200,320),W(1)]};
const scL={p:()=>[L(-12,0,12,0),R(-10,4,20,20),W(.5),L(-10,4,10,24),L(10,4,-10,24),W(1)],e:()=>[R(-4,-205,8,10),L(0,-200,0,-196),P([-12,-196,12,-196,9,-190,-9,-190],1),R(-9,-190,18,28),W(.5),L(0,-190,0,-162),L(-9,-176,9,-176),W(1),P([-9,-162,9,-162,6,-156,-6,-156],1)]};
const scP={p:()=>[L(-35,0,35,0),L(0,0,0,14),RR(-30,12,60,7,3)],e:()=>[R(-4,-212,8,8),S([0,-208,0,-222,6,-228],0),RR(-32,-232,64,8,3),W(.5),DS(1),L(-28,-224,-40,-170),L(28,-224,40,-170),DS(0),W(1)]};
const scA={p:()=>[L(-8,0,8,0),S([0,0,10,18,18,32],0),C(18,38,12),W(.5),C(18,38,5),W(1)],e:()=>[R(-5,-160,10,16),S([0,-152,22,-158,40,-170],0),P([30,-170,50,-170,56,-150,24,-150],1),W(.5),L(40,-150,40,-140),W(1)]};
SYM.curtain={n:['Curtain','Cortina'],c:'mob',sp:['sala','dor','com','ofi'],w:200,h:20,eh:240,rs:'w',sh:1,wallI:1,p:curtP,e:curtE,iso:curtI};
SYM.sconceU={n:['Wall light up/down','Aplique arriba y abajo'],c:'ilu',sp:['sala','dor','ofi','ext','ban'],w:20,h:14,lt:{z:195,r:170,k:'w'},...scU};
SYM.sconceG={n:['Globe wall light','Aplique de globo'],c:'ilu',sp:['sala','dor','ban','com'],w:22,h:26,lt:{z:180,r:180,k:'w'},...scG};
SYM.sconceL={n:['Wall lantern','Farol de pared'],c:'ilu',sp:['ext'],w:24,h:26,lt:{z:180,r:200,k:'w'},...scL};
SYM.sconceP={n:['Picture light','Luz de cuadro'],c:'ilu',sp:['sala','com','ofi'],w:70,h:20,lt:{z:220,r:120,k:'w'},...scP};
SYM.sconceA={n:['Swing-arm wall lamp','Aplique de brazo'],c:'ilu',sp:['dor','sala','ofi'],w:30,h:50,lt:{z:160,r:150,k:'w'},...scA};
/* wall openings (vanos): rectangular and arched. Profile in (s across, z up from the sill), closed, counter-clockwise from bottom-left */
const ARCHK={r:['Rectangular','Rectangular'],semi:['Round arch','Medio punto'],seg:['Segmental arch','Rebajado'],oji:['Pointed arch','Ojival'],carp:['Basket arch','Carpanel'],herr:['Horseshoe arch','Herradura'],tud:['Tudor arch','Tudor']};
function archRise(k,w,ar){if(k==='r')return 0;if(k==='semi')return w/2;if(k==='oji')return ar||w*.866;if(k==='herr'){const t=.45,R=w/2/Math.cos(t);return R+R*Math.sin(t)}if(k==='seg')return ar||w*.18;if(k==='carp')return ar||w*.32;if(k==='tud')return ar||w*.28;return 0}
function archCurve(k,w,zs,rho,n){/* points of the arch from the right springing to the left one */const q=[];n=n||24;const h2=w/2;
  if(k==='semi'||k==='carp'){for(let i=0;i<=n;i++){const a=Math.PI*i/n;q.push([h2*Math.cos(a),zs+(k==='semi'?h2:rho)*Math.sin(a)])}return q}
  if(k==='seg'){const R=(h2*h2+rho*rho)/(2*rho),cy=zs+rho-R;const a0=Math.atan2(zs-cy,h2);for(let i=0;i<=n;i++){const a=a0+(Math.PI-2*a0)*i/n;q.push([R*Math.cos(a),cy+R*Math.sin(a)])}return q}
  if(k==='herr'){const t=.45,R=h2/Math.cos(t),cy=zs+R*Math.sin(t);for(let i=0;i<=n;i++){const a=-t+(Math.PI+2*t)*i/n;q.push([R*Math.cos(a),cy+R*Math.sin(a)])}return q}
  if(k==='oji'){const r_=Math.max(rho,h2*1.02);const R=(h2*h2+r_*r_)/w,cx=h2-R;const a1=Math.acos(-cx/R);const m=Math.ceil(n/2);for(let i=0;i<=m;i++){const a=a1*i/m;q.push([cx+R*Math.cos(a),zs+R*Math.sin(a)])}for(let i=m-1;i>=0;i--){const p=q[i];q.push([-p[0],p[1]])}return q}
  if(k==='tud'){const a=w*.2,ph=1.0;const m=Math.ceil(n/3);for(let i=0;i<=m;i++){const t=ph*i/m;q.push([h2-a+a*Math.cos(t),zs+a*Math.sin(t)])}q.push([0,zs+Math.max(rho,a*Math.sin(ph)+2)]);for(let i=m;i>=0;i--){const p=q[i];q.push([-p[0],p[1]])}return q}
  return [[h2,zs],[-h2,zs]]}
function archPts(k,w,h,ar,n){const rho=Math.min(archRise(k,w,ar),h*.95);const zs=h-rho;const c=archCurve(k||'r',w,zs,rho,n);return [[-w/2,0],[w/2,0],...c]}
const vanoK=(s,o)=>(o&&o.ak)||s.ak||'r';
function vanoE(key){return (w,h,o)=>{const s=SYM[key];const k=vanoK(s,o);const H=h||s.eh||220;const P_=archPts(k,w,H,o&&o.ar);const out=[P(P_.flatMap(p=>[p[0],-p[1]]),1)];if(k!=='r'){const rho=Math.min(archRise(k,w,o&&o.ar),H*.95);const zs=H-rho;const ex=archCurve(k,w+24,zs,rho+(k==='seg'||k==='carp'||k==='tud'?12:12),24);const ins=archCurve(k,w,zs,rho,24);out.push(W(.7),S(ex.flatMap(p=>[p[0],-p[1]]),0),W(.5));for(let i=2;i<ins.length-1;i+=3){out.push(L(ins[i][0],-ins[i][1],ex[i][0],-ex[i][1]))}out.push(L(w/2,-zs,w/2+12,-zs),L(-w/2,-zs,-w/2-12,-zs),W(1))}return out}}
function vanoP(key){return (w,h,o)=>{const s=SYM[key];const k=vanoK(s,o);const t=h||15;const out=[L(-w/2,0,-w/2,t),L(w/2,0,w/2,t)];if(k!=='r')out.push(W(.5),DS(1),L(-w/2,0,w/2,0),L(-w/2,t,w/2,t),DS(0),W(1));return out}}
function vanoIso(key,o,W,Hh,q){const s=SYM[key];const k=vanoK(s,o);return [['p',archPts(k,W,Hh,o&&o.ar).flatMap(p=>q(p[0],p[1])),true]]}
[['vanoR','r',210],['vanoS','semi',240],['vanoG','seg',230],['vanoO','oji',260],['vanoC','carp',240],['vanoH','herr',250],['vanoT','tud',235]].forEach(([k,ak,eh])=>{const n=ARCHK[ak];SYM[k]={n:[ak==='r'?'Rectangular opening':'Opening, '+n[0].toLowerCase(),ak==='r'?'Vano rectangular':'Vano '+n[1].toLowerCase()],c:'abe',sp:['sala','com','coc','dor','ofi','ext'],w:100,h:15,rs:'w',eh,sill:0,ak,sh:1,vano:1,p:vanoP(k),e:vanoE(k)}});
const inkP=(w,h,o)=>{const b=(o&&o.ib)||[-.5,-1];return [R(b[0]*w,b[1]*h,w,h)]};SYM._ink={n:['Brush stroke','Trazo de pincel'],c:'ext',hide:1,sh:1,w:100,h:100,rs:'wh',p:inkP,e:inkP,iso:inkP};
SYM._shp={n:['Shape','Forma'],c:'shp',hide:1,sh:1,w:100,h:100,rs:'wh',p:shpP,e:shpP};
window.DBS={archPts,archRise,ARCHK,M3,roofGeo,stairSteps,stairDef,STK,isoP,isoPrims,isoBox,isoH,BILL,get H(){return HAND},set H(v){HAND=Math.max(0,Math.min(1,+v||0))},SYM,CAT,SPC,TEX,PARAM,draw,box,prims,sk,bbox,tex,tr,rng,kitMods,offs};
})();

