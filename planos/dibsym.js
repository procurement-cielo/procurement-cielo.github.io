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
    else if(k==='p'||k==='s'){const pts=[];for(let i=0;i<q[1].length;i+=2)pts.push(...f(q[1][i],q[1][i+1]));out.push([k,pts,q[2]])}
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
    else if(k==='t'){if(t>.6){x.save();x.fillStyle=x.strokeStyle;x.font=`600 ${q[4]}px Montserrat,system-ui,sans-serif`;x.textBaseline='bottom';x.fillText(q[3],q[1],q[2]);x.restore()}}}x.setLineDash([])}

/* bounding box of primitives */
function bbox(prims){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(x,y)=>{x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)};
  for(const q of prims){const k=q[0];if(k==='l'){add(q[1],q[2]);add(q[3],q[4])}else if(k==='r'||k==='rr'){add(q[1],q[2]);add(q[1]+q[3],q[2]+q[4])}else if(k==='c'||k==='d'){add(q[1]-q[3],q[2]-q[3]);add(q[1]+q[3],q[2]+q[3])}else if(k==='e'){add(q[1]-q[3],q[2]-q[4]);add(q[1]+q[3],q[2]+q[4])}
    else if(k==='a'){const a0=q[4],a1=q[5];for(let a=a0;a<=a1+.01;a+=Math.max(1,(a1-a0)/24))add(q[1]+Math.cos(a*Math.PI/180)*q[3],q[2]+Math.sin(a*Math.PI/180)*q[3])}else if(k==='p'||k==='s'){for(let i=0;i<q[1].length;i+=2)add(q[1][i],q[1][i+1])}}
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
const treeE=(w,h,seed)=>{const tw=Math.max(10,w*.05);return [S([-tw,0,-tw*.8,-h*.2,-tw*.6,-h*.38],0),S([tw,0,tw*.8,-h*.2,tw*.6,-h*.38],0),L(-tw*1.6,0,tw*1.6,0),cloud(0,-h*.64,w/2,h*.34,9,.1,seed),W(.55),S([0,-h*.38,-w*.1,-h*.55,-w*.2,-h*.65],0),S([0,-h*.4,w*.12,-h*.58,w*.18,-h*.7],0),W(1)]};
const palmP=(d)=>{const r=d/2;const o=[C(0,0,12)];for(let i=0;i<8;i++){const a=i/8*6.28+.2;const c=Math.cos(a),s=Math.sin(a),px=-s,py=c;o.push(S([c*12,s*12,c*r*.55+px*r*.12,s*r*.55+py*r*.12,c*r+px*r*.05,s*r+py*r*.05],0));o.push(W(.5));for(let k=1;k<5;k++){const u=k/5;const bx=c*r*u+px*r*.1*u,by=s*r*u+py*r*.1*u;o.push(L(bx,by,bx+(c*.5+px)*r*.16,by+(s*.5+py)*r*.16),L(bx,by,bx+(c*.5-px)*r*.13,by+(s*.5-py)*r*.13))}o.push(W(1))}return o};
const palmE=(w,h)=>{const o=[S([-12,0,-8,-h*.4,4,-h*.8],0),S([10,0,12,-h*.4,16,-h*.8],0),W(.5)];for(let i=1;i<9;i++){const y=-h*.8*i/9;o.push(L(-11+i*1.6,y,11+i*.6,y-4))}o.push(W(1));const top=[10,-h*.8];
  [[-1,.15],[-1,.45],[-1,.8],[1,.15],[1,.45],[1,.8],[0,1]].forEach(([sd,d])=>{const ex=top[0]+sd*w/2*(sd?1:0)+(sd?0:6),ey=top[1]+(sd?h*.08*d:-h*.12);const mx=top[0]+sd*w*.25,my=top[1]-h*.12*(1-d*.6);o.push(S([top[0],top[1],mx,my,ex,ey],0));o.push(W(.5));for(let k=1;k<5;k++){const u=k/5;const bx=top[0]+(ex-top[0])*u,by=top[1]+(my-top[1])*Math.sin(u*Math.PI)*1.1+(ey-top[1])*u*u;o.push(L(bx,by,bx+sd*6,by+12))}o.push(W(1))});return o};
const shrubP=(d,seed)=>[cloud(0,0,d/2,d/2,8,.14,seed),W(.5),cloud(0,0,d*.25,d*.25,6,.2,seed+3),W(1)];
const shrubE=(w,h,seed)=>{const c=cloud(0,-h/2,w/2,h/2,8,.14,seed);const pts=c[1].filter((_,i)=>true);/* flatten the bottom */for(let i=1;i<pts.length;i+=2)pts[i]=Math.min(pts[i],0);return [S(pts,1),L(-w/2-8,0,w/2+8,0)]};
const personE=()=>[C(0,-159,10.5),P([-7,-147,-22,-140,-26,-96,-21,-95,-17,-121,-16,-88,-13,0,-3,0,0,-80,3,0,13,0,16,-88,17,-121,21,-95,26,-96,22,-140,7,-147],1)];
const personP=()=>[E(0,0,27,13),C(0,0,10),L(0,-10,0,-14)];

/* ---------- library ---------- */
/* each: n [en,es], c category, sp spaces, w,h default plan size (cm), p(w,h) plan prims, e(w,h) elevation prims (optional, y up is negative), rs 'w'|'wh' resizable */
const CAT=[['mob',['Furniture','Mobiliario']],['dor',['Bedroom','Dormitorio']],['coc',['Kitchen','Cocina']],['ban',['Bathroom','Baño']],['lav',['Laundry & equipment','Lavandería y equipos']],['ext',['Outdoor & planting','Exterior y vegetación']],['per',['People & cars','Personas y autos']],['abe',['Doors & windows','Puertas y ventanas']],['ilu',['Lighting','Iluminación']]];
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
 palm:{n:['Palm','Palmera'],c:'ext',sp:['ext'],w:320,h:320,p:()=>palmP(320),e:()=>palmE(320,700)},
 shrub:{n:['Shrub','Arbusto'],c:'ext',sp:['ext','sala'],w:120,h:120,p:()=>shrubP(120,9),e:()=>shrubE(130,100,9)},
 bench:{n:['Outdoor bench','Banca exterior'],c:'ext',sp:['ext'],w:150,h:45,p:()=>{const o=[R(-75,-22.5,150,45),W(.5)];for(let y=-12;y<20;y+=11)o.push(L(-75,y,75,y));o.push(W(1));return o},e:()=>[R(-75,-45,150,6),L(-65,-39,-65,0),L(65,-39,65,0),L(-75,-75,75,-75),L(-75,-65,75,-65),L(-68,-45,-68,-75),L(68,-45,68,-75)]},
 umb:{n:['Patio table + umbrella','Mesa con sombrilla'],c:'ext',sp:['ext'],w:260,h:260,p:()=>{const o=[W(.5),C(0,0,130)];for(let i=0;i<8;i++){const a=i/8*6.28;o.push(L(0,0,Math.cos(a)*130,Math.sin(a)*130))}o.push(W(1),C(0,0,45));for(let i=0;i<4;i++)o.push(...tr(chairP(),Math.cos(i*Math.PI/2)*72,Math.sin(i*Math.PI/2)*72,i*90+90));return o},e:()=>[R(-45,-74,90,4),L(0,-70,0,-4),L(-25,0,25,0),L(0,-74,0,-230),S([-130,-200,-60,-232,0,-245,60,-232,130,-200],0),L(-130,-200,130,-200)]},
 personP:{n:['Person','Persona'],c:'per',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:60,h:30,p:()=>personP(),e:()=>personE()},
 personS:{n:['Person sitting','Persona sentada'],c:'per',sp:['sala','com','ofi'],w:60,h:60,p:()=>[...personP(),L(-14,8,-12,34),L(14,8,12,34)],e:()=>[C(4,-122,10),P([0,-111,-6,-104,-10,-60,-6,-46,30,-46,32,0,40,0,38,-50,30,-54,4,-56,4,-90,18,-74,26,-74,8,-102,10,-111],1)]},
 child:{n:['Child','Niño'],c:'per',sp:['sala','ext','dor'],w:40,h:22,p:()=>[E(0,0,18,9),C(0,0,7.5)],e:()=>[C(0,-104,9),P([-5,-95,-15,-90,-17,-62,-13,-61,-11,-79,-10,-56,-8,0,-2,0,0,-52,2,0,8,0,10,-56,11,-79,13,-61,17,-62,15,-90,5,-95],1)]},
 car:{n:['Car','Auto'],c:'per',sp:['ext'],w:180,h:450,p:()=>[RR(-90,-225,180,450,32),P([-74,-110,74,-110,64,-60,-64,-60],1),RR(-68,-60,136,170,14),P([-66,110,66,110,72,150,-72,150],1),L(-90,-95,-104,-88),L(90,-95,104,-88)],e:()=>[S([-225,-30,-226,-66,-205,-80,-130,-86,-86,-140,58,-146,118,-92,210,-82,226,-62,225,-30],0),C(-150,-33,32),C(150,-33,32),W(.6),C(-150,-33,14),C(150,-33,14),W(1),L(-118,-30,118,-30),L(-225,-30,-182,-30),L(182,-30,225,-30),P([-112,-88,-80,-132,-10,-136,-10,-88],1),P([2,-88,2,-136,52,-138,98,-90],1)]},
 bike:{n:['Bicycle','Bicicleta'],c:'per',sp:['ext'],w:60,h:175,p:()=>[L(0,-85,0,85),L(-28,-70,28,-70),W(.6),L(-4,-88,4,-88),L(-4,85,4,85),W(1)],e:()=>[C(-55,-34,33),C(55,-34,33),P([-55,-34,-12,-34,24,-70,-20,-70,-12,-34],0),L(24,-70,55,-34),L(24,-70,20,-86),L(12,-86,30,-86),L(-20,-70,-24,-80),L(-32,-80,-14,-80)]},
 door:{n:['Swing door','Puerta abatible'],c:'abe',sp:['sala','com','coc','dor','ban','lav','ofi','ext'],w:90,h:15,rs:'w',eh:210,pc:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(1),R(-w/2,h/2-2.5,w,5)],p:(w,h=15)=>[L(-w/2,0,-w/2,h),L(w/2,0,w/2,h),L(-w/2,0,-w/2,-w),W(.45),L(-w/2,0,w/2,0),L(-w/2,h,w/2,h),W(.6),DS(1),A(-w/2,0,w,-90,0),DS(0),W(1)],e:(w,h)=>[R(-w/2,-h,w,h),W(.6),R(-w/2+5,-h+5,w-10,h-5),W(1),L(w/2-14,-100,w/2-6,-100),D(w/2-8,-100,1.5)]},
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
const PARAM={_wall:{n:['Wall (draw it)','Pared (dibújala)'],f:wallPar},_sofa:{n:['Sofa (draw it)','Sofá paramétrico'],f:sofaPar},_kit:{n:['Kitchen run (draw it)','Cocina paramétrica'],f:kitPar},_floor:{n:['Floor level','Nivel de piso'],f:floorPar}};

/* ---------- draw one symbol ----------
 o: {k: px per cm, x,y center (px), a rotation (rad), fx mirror, w,h (cm, resizable), lw px, ov px, col, seed, t progress} */
function prims(key,view,w,h,o){if(PARAM[key])return PARAM[key].f(o||{});const s=SYM[key];if(!s)return [];const W_=w||s.w,H_=h||(view==='e'?(s.eh||0):s.h);if(view==='e'){if(!s.e)return [];return s.e(W_,H_||s.eh||0)}if(o&&o.cl&&s.pc)return s.pc(W_,H_);return s.p(W_,H_)}
function draw(x,key,view,o){const pr=prims(key,view,o.w,o.h,o);const k=o.k||1;x.save();x.translate(o.x||0,o.y||0);if(o.a)x.rotate(o.a);if(o.fx)x.scale(-1,1);x.scale(k,k);x.strokeStyle=o.col||'#1D1F1E';
  sk(x,pr,{lw:(o.lw||1.5)/k,ov:(o.ov==null?(o.lw||1.5)*3.2:o.ov)/k,j:(o.lw||1.5)*.7/k,seed:o.seed||1,t:o.t});x.restore()}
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
window.DBS={get H(){return HAND},set H(v){HAND=Math.max(0,Math.min(1,+v||0))},SYM,CAT,SPC,TEX,PARAM,draw,box,prims,sk,bbox,tex,tr,rng,kitMods,offs};
})();

