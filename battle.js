/* 지도 위 병사들: 대열, 행군, 전투, 먼지·화살·불길, 소리 */
const SN=Math.sin(50*Math.PI/180),CS=Math.cos(50*Math.PI/180),TAU=Math.PI*2,clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},rand=(a,b)=>a+Math.random()*(b-a);
const ground=(x,y)=>{const w=GEO.gw,g=GEO.gh,u=clamp(x/MAP.w*w-.5,0,w-1.01),v=clamp(y/MAP.h*g-.5,0,g-1.01),i=u|0,j=v|0,a=u-i,b=v-j,H=GEO.h,q=j*w+i;return((H[q]*(1-a)+H[q+1]*a)*(1-b)+(H[q+w]*(1-a)+H[q+w+1]*a)*b)/10};
const dirOf=(dx,dy)=>(Math.round(Math.atan2(-dx,dy)/(Math.PI/4))+8)&7;
const Field={groups:new Map(),hero:null,fights:[],dust:[],arrows:[],fires:[],smoke:[],spark:[],bodies:[],shots:[],block:[],engine:new Map(),shake:0,time:0};
const CAP=46;
const shown=a=>{const t=a[0]+a[1]+a[2]+a[3];if(t<=CAP)return a.slice();const r=a.map(n=>n?Math.max(1,Math.round(n*CAP/t)):0);return r};
/* 대열: 앞줄 창병·검병, 뒷줄 궁수, 양옆 기사. 앞(face) 방향 단위벡터 */
function slots(n,c,f){const m=n[0]+n[1],cols=clamp(Math.ceil(Math.sqrt((m||n[2])*2.7)),4,11),out=[[],[],[],[]],R=[-f[1],f[0]],put=(k,x,y)=>out[k].push([c[0]+R[0]*x+f[0]*y,c[1]+(R[1]*x+f[1]*y)*1.0]);const rows=Math.ceil(m/cols)+Math.ceil(n[2]/cols),top=(rows-1)*3.1;
 for(let i=0;i<m;i++){const r=i/cols|0,w=Math.min(cols,m-r*cols);put(i<n[0]?0:1,(i%cols-(w-1)/2)*6.7+(r%2)*1.5,top-r*6.2)}const r0=Math.ceil(m/cols);
 for(let i=0;i<n[2];i++){const r=i/cols|0,w=Math.min(cols,n[2]-r*cols);put(2,(i%cols-(w-1)/2)*7+(r%2)*1.5,top-(r0+r)*6.2-1)}
 for(let i=0;i<n[3];i++){const s=i%2?1:-1,q=i>>1;put(3,s*(cols*3.35+7+(q/3|0)*10),top-2-(q%3)*10)}return out}
/* 성과 마을은 뚫고 지나갈 수 없다 */
function eject(u){if(u.top)return;for(const b of Field.block){const dx=(u.x-b[0])/b[2],dy=(u.y-b[1])/b[3],q=dx*dx+dy*dy;if(q<1){const l=Math.sqrt(q)||.01;u.x=b[0]+(q?dx/l:0)*b[2];u.y=b[1]+(q?dy/l:1)*b[3]}}}
const outside=s=>{if(s[2])return s;const u={x:s[0],y:s[1]};eject(u);return[u.x,u.y]};
/* 성벽 위 자리: 성문과 포대를 피해 앞쪽 벽에 선다 */
const both=a=>a.flatMap(x=>[x,-x]),RAMPS=[[],both([10,14,18,22,26,30,33.5,36.2]),both([11,15,29,32.5,35.4,37.2]),both([11,15,29,32.5,35.4,37.2]),both([11,14.8,27.6,37.4])];
const onWall=(w,x)=>{const y=w[1]+w[3]*Math.sqrt(1-(x/w[2])**2);return[w[0]+x,y,w[4]+ground(w[0],w[1])-ground(w[0]+x,y),w[1]+29.05]};
/* 지키는 쪽이 서는 자리. 성 그림 위의 [가로, 화면 높이, 앞뒤] */
const KEEP=[[-6.5,3,16],[7,3,16],[0,4,15.5],[-13.6,6,14],[13.8,6,14],[-23.6,-16.5,-9],[23.6,-16.5,-9],[-23.6,-13,-5],[23.6,-13,-5],[-3.4,-18.3,3],[4,-18.3,3],[-16,-21.6,-20],[17,-21.6,-20],[-17.5,-12,-8],[17.4,-12.5,-8],[17,-7.5,-3],[-19,-8,-3]];
function posts(c,castle,w,lv){const[x,y]=c,hi=w?RAMPS[lv].map(q=>onWall(w,q)):[],lo=[],row=(a,v)=>{for(const q of a)lo.push([x+q,y+v,0,0])};
 if(castle){const g=ground(x,y);for(const[a,v,b]of KEEP)hi.push([x+a,y+b,(b*SN-v)/CS+g-ground(x+a,y+b),y+3.2+b*.004]);if(w){row([0,-5,5,-10,10,-15,15,-20,20],24.6);row([-26,26,-30,30],17)}}
 else if(w){row([0,-5,5,-10,10,-15,15,-20,20],22.5);row([-2.5,2.5,-8,8,-25,25,-30,30],17);row([-32,32,-28,28],8);row([-33,33,-29,29],0)}
 else{row([0,-4.8,4.8,-9.6,9.6,-13.6,13.6],17.4);row([-2.4,2.4,-7.2,7.2,-12,12,-17.5,17.5],13.4);row([-22,22,-19,19],8);row([-24,24,-21,21],2);row([-24,24],-4)}
 return[hi,lo]}
/* U 를 안쪽 자리에 세우고 모자라면 채운다. 창병은 앞줄, 궁수는 높은 곳, 기사는 성문 뒤 */
function garrison(U,n,c,castle,w,lv){const[hi,lo]=posts(c,castle,w,lv),cap=hi.length+lo.length,T=n[0]+n[1]+n[2]+n[3];if(T>cap)n=n.map(v=>v?Math.max(1,Math.floor(v*cap/T)):0);const by=[[],[],[],[]],out=[],gate=w?[c[0],c[1]+36]:castle?[c[0],c[1]+27]:null;for(const u of U)by[u.k].push(u);
 for(const k of[2,3,0,1])for(let j=0;j<n[k];j++){const s=k===2?hi.shift()||lo.pop():lo.shift()||hi.shift();if(!s)break;let u=by[k][j];if(!u){u=soldier(k,s[0],s[1]);u.top=s[2];u.z=s[3];u.ins=true}else if(u.ins||!gate){if(u.ins){u.x=s[0];u.y=s[1];u.top=s[2];u.z=s[3]}else u.ins=true}u.slot=s;u.gate=gate;u.wait=0;out.push(u)}return out}
/* 성문까지 걸어가 안으로 들어간다. 자리에 닿으면 true */
function goIn(u,dt){const v=(u.k>2?46:31)*u.v,s=u.slot;if(!u.ins){if(u.top){u.x=s[0];u.y=s[1];u.top=s[2];u.z=s[3];u.ins=true;return true}if(walkTo(u,u.gate[0]+(u.ph%4-2),u.gate[1],v,dt)){u.x=s[0];u.y=s[1];u.top=s[2];u.z=s[3];u.in=Field.time;u.ins=true}else eject(u);return false}return walkTo(u,s[0],s[1],v,dt)}
const soldier=(k,x,y)=>({k,x,y,tx:x,ty:y,d:0,st:0,ph:Math.random()*9,v:rand(.88,1.12),in:Field.time});
/* 무리의 인원을 맞춘다. spawn 에서 걸어 나온다 */
function muster(key,i,a,c,f,spawn,quick,w){let g=Field.groups.get(key);if(!g){g={key,i,u:[],c,f};Field.groups.set(key,g)}g.i=i;g.c=c;g.f=f;g.path=null;const n=shown(a),S=slots(n,c,f).map(l=>l.map(outside));if(w){const R=RAMPS[w[5]];for(let j=0;j<Math.min(n[2],R.length);j++)S[2][j]=onWall(w,R[j])}const by=[[],[],[],[]];for(const u of g.u)by[u.k].push(u);g.u=[];
 for(let k=0;k<4;k++)for(let j=0;j<n[k];j++){const s=S[k][j];let u=by[k][j];if(!u){const p=spawn||s;u=soldier(k,p[0]+rand(-3,3),p[1]+rand(-1,3));if(spawn)u.wait=Field.time+j*.05}/* 성안에 있었으면 성문으로 나온다 */if(u.slot){if(u.ins&&u.gate&&!s[2]){u.x=u.gate[0]+rand(-3,3);u.y=u.gate[1]+rand(0,2);u.in=Field.time}u.slot=null;u.ins=false}u.tx=s[0];u.ty=s[1];u.z=s[3]||0;if((u.top||0)!==(s[2]||0)||s[2]){if(!u.top&&s[2])u.in=Field.time;u.top=s[2]||0;if(u.top){u.x=s[0];u.y=s[1];u.wait=0}}if(quick){u.x=s[0];u.y=s[1]}g.u.push(u)}return g}
const drop=k=>Field.groups.delete(k);
function pathLen(p){let s=0;p.d=[0];for(let i=1;i<p.length;i++)p.d.push(s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return p.L=s}
function along(p,s){let i=1;while(i<p.length-1&&p.d[i]<s)i++;const a=p[i-1],b=p[i],l=p.d[i]-p.d[i-1]||1,t=(s-p.d[i-1])/l,dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,dx,dy]}
function walkTo(u,x,y,v,dt){const dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);if(d<.45){u.x=x;u.y=y;return true}const m=Math.min(d,v*dt);u.x+=dx/d*m;u.y+=dy/d*m;u.d=dirOf(dx,dy);u.st=1;u.gait=v/(u.k>2?30:19);return false}
function puff(x,y,n=1,s=1){for(let i=0;i<n;i++)if(Field.dust.length<260)Field.dust.push({x:x+rand(-2,2),y:y+rand(-1.500,1.500),z:0,r:rand(1.600,3.400)*s,t:0,l:rand(.7,1.400),vx:rand(-2,2)})}
function burn(x,y,t,s=1){Field.fires.push({x,y,t:0,l:t,s})}
function step(dt){const F=Field;F.time+=dt;F.shake=Math.max(0,F.shake-dt*2.200);
 for(const g of F.groups.values()){if(g.busy)continue;if(g.path){g.s=Math.min(g.s1,g.s+g.v*dt);const cols=6;g.u.forEach((u,j)=>{const lag=(j/cols|0)*6.500+(u.k>2?-9:0),q=along(g.path,clamp(g.s-lag+10,0,g.path.L)),w=(j%cols-2.500)*5.200*(u.k>2?1.400:1),x=q[0]-q[3]*w,y=q[1]+q[2]*w;if(walkTo(u,x,y,g.v*1.900,dt)&&g.s>=g.s1){u.st=0;u.d=dirOf(q[2],q[3])}else if(Math.random()<dt*(u.k>2?3.500:.9))puff(u.x,u.y);eject(u)});continue}
  for(const u of g.u){if(u.slot){if(goIn(u,dt)){u.st=0;u.d=dirOf(g.f[0],g.f[1])}continue}if(u.wait>F.time){u.st=0;continue}if(walkTo(u,u.tx,u.ty,(u.k>2?40:25)*u.v,dt)){u.st=0;u.d=dirOf(g.f[0],g.f[1])}else if(Math.random()<dt*.5)puff(u.x,u.y);if(u.st)eject(u)}}
 {const u=F.hero;if(u&&!u.busy){const g=u.g;if(g&&(!g.path||!g.u.length))u.g=null;if(u.g){const q=along(g.path,clamp(g.s+17,0,g.path.L));if(walkTo(u,q[0],q[1],g.v*1.900,dt)){u.st=0;u.d=dirOf(q[2],q[3])}else if(Math.random()<dt*5)puff(u.x,u.y,1,1.300);eject(u)}else if(u.path){u.s=Math.min(u.path.L,(u.s||0)+64*dt);const q=along(u.path,u.s);if(walkTo(u,q[0],q[1],120,dt)&&u.s>=u.path.L)u.path=null;else if(Math.random()<dt*7)puff(u.x,u.y,1,1.300)}else if(walkTo(u,u.tx,u.ty,48,dt)){u.st=0;u.d=0}}}
 for(let i=F.fights.length-1;i>=0;i--)if(F.fights[i].step(dt))F.fights.splice(i,1);
 const age=a=>{for(let i=a.length-1;i>=0;i--)if((a[i].t+=dt)>a[i].l)a.splice(i,1)};age(F.dust);age(F.smoke);age(F.spark);age(F.fires);
 for(let i=F.arrows.length-1;i>=0;i--){const a=F.arrows[i];a.t+=dt;if(a.t>a.l){F.arrows.splice(i,1);if(Math.random()<.4)puff(a.x1,a.y1,1,.6)}}
 for(let i=F.shots.length-1;i>=0;i--){const a=F.shots[i];a.t+=dt;if(a.type&&Math.random()<dt*20)F.smoke.push({x:a.x0+(a.x1-a.x0)*a.t/a.l,y:a.y0+(a.y1-a.y0)*a.t/a.l,z:a.z0*(1-a.t/a.l)+Math.sin(Math.min(1,a.t/a.l)*Math.PI)*a.arc,r:.7,t:0,l:.5,v:0,g:1,a:.3});if(a.t>=a.l){F.shots.splice(i,1);a.hit()}}
 for(const f of F.fires){if(Math.random()<dt*11&&F.smoke.length<240)F.smoke.push({x:f.x+rand(-2,2),y:f.y,z:rand(3,7)*f.s,r:rand(2.500,4.500)*f.s,t:0,l:rand(2,3.600),v:rand(9,15),g:f.t>f.l*.6?1:0})}
 for(const s of F.smoke){s.z+=s.v*dt;s.x+=dt*3.500;s.r+=dt*2.600}for(const b of F.bodies)b.t+=dt;while(F.bodies.length>220)F.bodies.shift()}

/* 한 판의 싸움. A,B: 병사 배열. dead: 병종별 쓰러질 수 [A,B]. 끝나면 done() */
function fight({A,B,ia,ib,dieA,dieB,T,wall,siege,at,win,onCount,done,home,guns=[],ring}){const F=Field,all=[...A.map(u=>(u.s=0,u)),...B.map(u=>(u.s=1,u))],side=[A,B],pool=[dieA.slice(),dieB.slice()],N=[tot4(dieA),tot4(dieB)],n0=[A.length,B.length],times=[[],[]];let t=0,end=0;for(const s of[0,1]){for(let i=0;i<N[s];i++)times[s].push(1+(i+Math.random())/N[s]*(T-1.900));times[s].sort((a,b)=>a-b)}for(const u of all){u.hit=rand(0,.6);u.shot=rand(.1,1.300);u.st=0;u.wait=0}snd.horn();
 for(const g of guns)g.cd=rand(.5,1.900);
 const kill=(v,s)=>{v.dead=true;pool[s][v.k]--;F.bodies.push({x:v.x,y:v.y+(v.top?4:0),k:v.k,d:v.d,i:s?ib:ia,t:0});puff(v.x,v.y,2);snd.hit();if(v.k>2)F.shake=Math.min(1,F.shake+.35);onCount&&onCount(A.filter(u=>!u.dead).length/n0[0],B.filter(u=>!u.dead).length/n0[1])},
 boom=(x,y,type)=>{puff(x,y,type?9:3,type?1.800:1);if(!type)return;snd.thud();F.shake=Math.min(1,F.shake+.4);for(let i=0;i<4;i++)F.spark.push({x:x+rand(-4,4),y:y+rand(-3,3),z:rand(1,6),t:0,l:.2});if(times[0].length&&!end){const c=A.filter(u=>!u.dead&&pool[0][u.k]>0).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));for(const v of c.slice(0,type))if(times[0].length&&Math.hypot(v.x-x,v.y-y)<14){times[0].shift();kill(v,0)}}};
 const f={at,A,B,ia,ib,ring,wall,step(dt){t+=dt;const live=[A.filter(u=>!u.dead),B.filter(u=>!u.dead)];
  for(const s of[0,1])while(times[s].length&&times[s][0]<t&&!end){times[s].shift();const o=live[1-s],c=live[s].filter(u=>pool[s][u.k]>0);if(!c.length)break;for(const u of c)u.q=o.length?Math.min(...o.map(e=>Math.hypot(e.x-u.x,e.y-u.y))):0;c.sort((a,b)=>a.q-b.q);const v=c[Math.min(c.length-1,Math.random()*3|0)];kill(v,s);live[s].splice(live[s].indexOf(v),1)}
  if(!end)for(const g of guns){g.cd-=dt;if(g.cd>0||!live[0].length||t>T-.8)continue;g.cd=rand(1.700,2.700)+(g.type===2?.8:0);F.engine.set(g.id,F.time);const v=live[0][Math.random()*live[0].length|0],x1=v.x+rand(-3,3),y1=v.y+rand(-2,2);setTimeout(()=>{if(F.fights.includes(f))F.shots.push({x0:g.x,y0:g.y,z0:g.h+[5,11,24][g.type],x1,y1,t:0,l:[.38,.95,1.350][g.type],arc:[4,34,52][g.type],type:g.type,hit:()=>boom(x1,y1,g.type)});g.type?snd.whoosh():snd.bow()},250)}
  const G2=live.map(l=>l.filter(u=>!u.top));
  if(!end&&t>T){end=t;/* 영웅은 이긴 쪽 편에 선다 */for(const u of all)if(u.k>3){u.i=win?ia:ib;puff(u.x,u.y,18,2);for(let q=0;q<10;q++)F.spark.push({x:u.x+rand(-9,9),y:u.y+rand(-6,6),z:rand(4,26),t:0,l:rand(.3,.6)})}onCount&&onCount(live[0].length/n0[0],live[1].length/n0[1],true);(win?snd.cheer:snd.fall)()}
  if(end){const w=win?0:1;for(const u of all)if(u.k>3){u.st=2;u.fr=11;live[0]=live[0].filter(q=>q!==u);live[1]=live[1].filter(q=>q!==u)}for(const u of live[w]){if(u.top&&u.k!==2){u.st=2;u.fr=11}else if(u.top){u.st=0}else if(u.k>2||t-end<.25){u.st=0}else{u.st=2;u.fr=11}}if(!win&&home)for(const u of live[0]){eject(u);walkTo(u,home[0]+(u.ph-4)*4,home[1]+(u.ph-4)*2,46,dt);if(Math.random()<dt*2)puff(u.x,u.y)}if(t-end>1.700){done(live[0],live[1]);return true}return false}
  for(const u of all){if(u.dead)continue;if(u.slot&&!(goIn(u,dt)&&u.ins))continue;const o=G2[1-u.s].length?G2[1-u.s]:live[1-u.s];if(!o.length){u.st=0;continue}if(!u.e||u.e.dead||Math.random()<dt*1.500){let b=1e9;for(const e of o){const q=(e.x-u.x)**2+((e.y-u.y)*1.200)**2+(u.k>2&&e.k===2?-400:0);if(q<b){b=q;u.e=e}}}
   const e=u.e,dx=e.x-u.x,dy=e.y-u.y,d=Math.hypot(dx,dy);
   if(u.k===2&&(u.slot||u.top||(d<78&&d>9)||e.top)&&d<120){u.d=dirOf(dx,dy);u.st=2;u.shot-=dt;const c=1-u.shot/1.500;u.fr=10+clamp(c*6|0,0,5);if(u.shot<=0){u.shot=rand(1.300,1.900);const z0=u.top||0;F.arrows.push({x0:u.x,y0:u.y,z0:z0+7,x1:e.x+rand(-4,4),y1:e.y+rand(-3,3),z1:e.top||0,t:0,l:.35+d/120});snd.bow()}continue}
   /* 지키는 쪽은 자리를 떠나지 않는다. 가까우면 찌르고 멀면 창을 던진다 */
   if(u.slot){u.d=dirOf(dx,dy);if(d<15){u.st=2;u.hit+=dt;u.fr=10+((u.hit*8)|0)%6;if(u.fr===13&&u.lf!==13&&Math.random()<.4){F.spark.push({x:(u.x+e.x)/2,y:(u.y+e.y)/2,z:7+(u.top||0)*.5,t:0,l:.13});snd.clash()}u.lf=u.fr}else if(u.k!==3&&d<75){u.shot-=dt;u.st=u.shot<.5?2:0;u.fr=10+clamp((.5-u.shot)*10|0,0,5);if(u.shot<=0){u.shot=rand(2.200,4.200);F.arrows.push({x0:u.x,y0:u.y,z0:(u.top||0)+7,x1:e.x+rand(-3,3),y1:e.y+rand(-2,2),z1:0,t:0,l:.4+d/110})}}else u.st=0;continue}
   if(u.top){u.st=0;continue}
   /* 치는 쪽은 성벽에 막혀 밖에서 싸운다 */
   if(ring&&u.s===0&&u.k!==2){const wx=(u.x-ring[0])/ring[2],wy=(u.y-ring[1])/ring[3];if(wx*wx+wy*wy<1.13&&d<60){u.st=2;u.d=dirOf(-wx,-wy);u.hit+=dt;u.fr=10+((u.hit*8.500)|0)%6;if(u.fr===13&&u.lf!==13&&Math.random()<.35){F.spark.push({x:u.x-wx*3,y:u.y-wy*3,z:6,t:0,l:.13});snd.clash()}u.lf=u.fr;continue}}
   const reach=(e.top?14:0)+(u.k>2?8.500:u.k===0?7:5.600);if(d>reach){let v=u.k>2?(t<2.600?58:34):t<2?27:19;if(d<40)for(const m of live[u.s]){if(m===u)continue;const mx=m.x-u.x,my=m.y-u.y,md=Math.hypot(mx,my);if(md<(u.k>2||m.k>2?10:7.200)&&(mx*dx+my*dy)>.55*md*d){v*=.12;break}}if(v<6){u.st=((t*1.500+u.ph)|0)%3?0:2;u.fr=11;u.d=dirOf(dx,dy);u.x+=dx/d*v*dt;u.y+=dy/d*v*dt;continue}u.st=1;u.x+=dx/d*v*dt*u.v;u.y+=dy/d*v*dt*u.v;u.d=dirOf(dx,dy);u.gait=v/(u.k>2?30:19);if(Math.random()<dt*(u.k>2?9:2))puff(u.x,u.y,1,u.k>2?1.400:1)}
   else{u.st=2;u.d=dirOf(dx,dy);u.hit+=dt;u.fr=10+((u.hit*8.500)|0)%6;if(u.fr===13&&u.lf!==13&&Math.random()<.45){F.spark.push({x:(u.x+e.x)/2,y:(u.y+e.y)/2,z:7,t:0,l:.13});snd.clash()}u.lf=u.fr}
  }
  /* 서로 겹치지 않게 밀어낸다 */
  const L=ring?G2[0]:[...G2[0],...G2[1]];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],ax=a.x-b.x,ay=(a.y-b.y)*1.150,r=(a.k>2?5.200:3.400)+(b.k>2?5.200:3.400)-(a.s!==b.s?1.600:0),q=ax*ax+ay*ay;if(q>=r*r)continue;const l=Math.sqrt(q)||.1,p=(r-l)*.5*Math.min(1,dt*20),wa=a.st===2&&a.k!==2?.4:1,wb=b.st===2&&b.k!==2?.4:1;a.x+=ax/l*p*wa;a.y+=ay/l*p*wa;b.x-=ax/l*p*wb;b.y-=ay/l*p*wb}for(const u of L)eject(u);
  if(siege&&t>1.400&&!end&&F.fires.length<7&&Math.random()<dt*.8)burn(siege[0]+rand(-17,17),siege[1]+rand(-8,10),rand(3,5),rand(.45,.8));if(wall&&Math.random()<dt*2.500)F.spark.push({x:at[0]+rand(-24,24),y:at[1]-8,z:rand(4,12),t:0,l:.15});return false}};F.fights.push(f);return f}
const tot4=a=>a[0]+a[1]+a[2]+a[3];

/* 소리는 모두 즉석에서 합성한다 */
const snd=(()=>{let c,out,nb,on=true,last={};const init=()=>{if(c)return c.resume?.();try{c=new(window.AudioContext||webkitAudioContext)();out=c.createDynamicsCompressor();const g=c.createGain();g.gain.value=.5;out.connect(g).connect(c.destination);nb=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch{c=null}};
 const ok=(k,gap)=>{if(!c||!on||c.state!=='running'||document.hidden)return 0;const t=c.currentTime;if(last[k]&&t-last[k]<gap)return 0;last[k]=t;return t};
 const env=(t,a,p,d)=>{const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(out);return g};
 const osc=(t,ty,f,a,p,d,f2)=>{const o=c.createOscillator();o.type=ty;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+a+d);o.connect(env(t,a,p,d));o.start(t);o.stop(t+a+d+.05)};
 const noise=(t,ft,f,q,a,p,d,f2)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const b=c.createBiquadFilter();b.type=ft;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);b.Q.value=q;s.connect(b).connect(env(t,a,p,d));s.start(t,Math.random());s.stop(t+a+d+.05)};
 return{init,get on(){return on},set on(v){on=v},
 drum(){const t=ok('dr',.05);if(!t)return;osc(t,'sine',105,.004,.7,.34,46);noise(t,'lowpass',420,1,.002,.18,.09)},
 step(){const t=ok('st',.07);if(t)noise(t,'lowpass',620,1,.004,.05,.07)},
 clash(){const t=ok('cl',.045);if(!t)return;const f=rand(1700,3600);osc(t,'triangle',f,.001,.07,.22);osc(t,'triangle',f*1.507,.001,.045,.16);osc(t,'square',f*2.310,.001,.012,.07);noise(t,'highpass',3200,1,.001,.06,.05)},
 hit(){const t=ok('hi',.06);if(!t)return;osc(t,'sine',rand(130,190),.002,.22,.11,60);noise(t,'bandpass',rand(500,900),2,.002,.13,.12)},
 bow(){const t=ok('bw',.05);if(!t)return;noise(t,'bandpass',2600,3,.01,.055,.24,800);osc(t,'triangle',210,.002,.05,.07,120)},
 horn(){const t=ok('ho',1.500);if(!t)return;for(const[f,s,d]of[[146.8,0,.55],[220,.5,1.100]])for(const k of[1,1.004,2.003]){const o=c.createOscillator(),l=c.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*k;l.type='lowpass';l.frequency.setValueAtTime(260,t+s);l.frequency.linearRampToValueAtTime(1150,t+s+.2);o.connect(l).connect(env(t+s,.09,k>2?.035:.1,d));o.start(t+s);o.stop(t+s+d+.3)}},
 thud(){const t=ok('th',.09);if(!t)return;osc(t,'sine',88,.003,.6,.45,32);noise(t,'lowpass',700,1,.004,.35,.35,140)},
 whoosh(){const t=ok('wh',.12);if(t)noise(t,'bandpass',500,2,.12,.12,.5,1300)},
 rumble(){const t=ok('ru',.5);if(!t)return;noise(t,'lowpass',150,1,.35,.55,1.700,55);noise(t+.5,'lowpass',210,1,.12,.3,1.200,60)},
 thunder(big){const t=ok('tn',.1);if(!t)return;noise(t,'highpass',2400,1,.001,.34,.09);noise(t,'bandpass',900,1,.002,.42,.3,200);osc(t,'sine',74,.004,big?.8:.6,big?1.500:.95,26);noise(t+.05,'lowpass',420,1,.02,big?.7:.5,big?2.100:1.350,60)},
 bell(){const t=ok('be',.3);if(!t)return;for(const[f,p,d]of[[523,.2,1.400],[784,.13,1.100],[1319,.06,.8]])osc(t,'sine',f,.004,p,d)},
 cheer(){const t=ok('ch',1);if(!t)return;for(let i=0;i<14;i++){const s=rand(0,.5),f=rand(300,620);noise(t+s,'bandpass',f,5,.09,.1,rand(.4,.8),f*1.350)}},
 fall(){const t=ok('fa',1);if(!t)return;osc(t,'sine',92,.01,.5,.9,38);osc(t+.42,'sine',78,.01,.5,1.100,34)},
 build(){const t=ok('bu',.05);if(!t)return;for(const s of[0,.13])noise(t+s,'bandpass',rand(900,1400),6,.001,.2,.07)},
 coin(){const t=ok('co',.05);if(!t)return;for(const s of[0,.06,.13])osc(t+s,'triangle',rand(2600,3900),.001,.06,.16)},
 crash(){const t=ok('cr',.4);if(!t)return;noise(t,'lowpass',900,1,.01,.5,1,120);osc(t,'sine',70,.01,.5,.7,30)}}})();
