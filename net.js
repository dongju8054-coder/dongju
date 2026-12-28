/* 웹사이트용 연결 : 로그인 없이 방 주소만으로 잇는다.
   무료 공용 중계 서버(MQTT) 여러 곳에 함께 붙어 하나가 끊겨도 이어지고, 내용은 방 주소에 든 열쇠로 잠가서 보낸다. */
window.crownNet=(()=>{
const HOSTS=window.CROWN_HOSTS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt','wss://public:public@public.cloud.shiftr.io:443/'],AB='abcdefghjkmnpqrstuvwxyz23456789',
 rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>AB[b%AB.length]).join(''),enc=new TextEncoder,dec=new TextDecoder,LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
const okc=c=>typeof c==='string'&&/^[a-z0-9]{12}$/.test(c),inUrl=()=>{const c=location.hash.slice(1);return okc(c)?c:null},me=rnd(10);
let code=inUrl()||(okc(LS.get('crown-room'))?LS.get('crown-room'):null),key=null,topic='',links=[],seq=Date.now(),up=null,peers=new Map,pres={},doc=null,docCb=[],peerCb=[],stateCb=null,lastSay=0,opened=null;
const owns=()=>!!(code&&LS.get('crown-own')===code);
/* 아주 작은 MQTT 3.1.1 */
const str=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b]},len=n=>{const o=[];do{let b=n%128;n=Math.floor(n/128);o.push(n?b|128:b)}while(n);return o},pkt=(h,...parts)=>{const n=parts.reduce((a,p)=>a+p.length,0),L=len(n),u=new Uint8Array(1+L.length+n);u[0]=h;u.set(L,1);let i=1+L.length;for(const p of parts){u.set(p,i);i+=p.length}return u};
function link(url){const U=new URL(url),au=U.username?[...str(U.username),...str(U.password)]:[];U.username=U.password='';url=U.href;const l={url,ok:false,t:0,wait:1500,n:0};let ws,buf=new Uint8Array(0),ping;l.send=u=>{if(l.ok&&ws.readyState===1)ws.send(u)};l.close=()=>{l.dead=true;clearInterval(ping);clearTimeout(l.t);try{l.ok&&ws.send(pkt(0xE0));ws.close()}catch{}};
 l.open=()=>{if(l.dead)return;clearTimeout(l.t);buf=new Uint8Array(0);try{ws=new WebSocket(url,'mqtt')}catch{return again()}const w=ws;w.binaryType='arraybuffer';const late=setTimeout(()=>{if(!l.ok)w.close()},12000);
  w.onopen=async()=>{const will=await seal({k:'b'});if(w.readyState!==1)return;w.send(pkt(0x10,str('MQTT'),[4,au.length?0b11000110:0b00000110,0,120],str('crown'+me),str(topic),[will.length>>8,will.length&255],will,au))};
  w.onmessage=e=>{const a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;for(;;){if(buf.length<2)return;let n=0,m=1,i=1,c;do{if(i>=buf.length)return;c=buf[i++];n+=(c&127)*m;m*=128}while(c&128);if(n>4e5){w.close();return}if(buf.length<i+n)return;const h=buf[0],p=buf.slice(i,i+n);buf=buf.slice(i+n);on(h,p)}};
  w.onclose=()=>{clearTimeout(late);clearInterval(ping);if(w!==ws)return;const was=l.ok;l.ok=false;if(was)status();again()};w.onerror=()=>{};
  const on=(h,p)=>{const t=h>>4;if(t===2){if(p[1]){w.close();return}w.send(pkt(0x82,[0,1],str(topic),[0]))}else if(t===9){if(p[2]===128){w.close();return}l.ok=true;l.wait=1500;clearInterval(ping);ping=setInterval(()=>l.send(pkt(0xC0)),45000);status();hello(true)}else if(t===3){const n=p[0]<<8|p[1];open(p.slice(2+n+((h>>1&3)?2:0)),l)}}};
 const again=()=>{if(l.dead)return;clearTimeout(l.t);l.t=setTimeout(l.open,l.wait+Math.random()*800);l.wait=Math.min(l.wait*1.7,30000)};l.kick=()=>{if(!l.ok&&!l.dead&&(!ws||ws.readyState>1)){l.wait=1500;l.open()}};return l}
/* 잠그고 푼다 */
async function seal(m){const iv=crypto.getRandomValues(new Uint8Array(12)),b=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({...m,f:me,s:++seq})))),u=new Uint8Array(12+b.length);u.set(iv);u.set(b,12);return u}
async function open(u,l){let m;try{m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12))))}catch{return}if(!m||typeof m.f!=='string'||!Number.isFinite(m.s))return;
 if(m.f===me){if(m.k==='b')hello();return}if(peers.size>40&&!peers.has(m.f))return;let p=peers.get(m.f);const fresh=!p||!p.on;if(!p)peers.set(m.f,p={seen:{},v:{}});p.via??=new Set;if(m.k==='b'){p.via.delete(l);if(p.on&&!p.via.size){p.on=false;tellPeers()}return}
 p.via.add(l);p.at=Date.now();if(m.s<=(p.seen[m.k]||0))return;p.seen[m.k]=m.s;
 if(m.k==='p'){p.on=true;p.v=m.v&&typeof m.v==='object'?m.v:{};if(fresh)hello(true);if((m.r||0)>(doc?.r||0)&&!docCb.asked){docCb.asked=setTimeout(()=>{docCb.asked=0;say('h',{})},700)}tellPeers()}
 else if(m.k==='h'){hello(true)}
 else if(m.k==='d'&&m.v&&Number.isFinite(m.r)&&m.r>(doc?.r||0)){doc={r:m.r,v:m.v};if(owns())LS.set('crown-doc',{c:code,...doc});for(const f of docCb)f(snap())}}
const say=async(k,m)=>{const ls=links,tp=topic;if(!key||!ls.some(l=>l.ok))return;const q=pkt(0x30,str(tp),await seal({k,...m}));for(const l of ls)l.send(q)};
/* 내 상태를 다시 알린다. 방장은 판도 함께 보낸다 */
let hT=0,hD=false;function hello(d){hD=hD||!!d;if(hT)return;hT=setTimeout(()=>{hT=0;lastSay=Date.now();say('p',{v:pres,r:doc?.r||0});if(doc&&owns()&&hD)say('d',doc);hD=false},120+Math.random()*180)}
const snap=()=>({id:'state',exists:!!doc,data:()=>doc?.v,metadata:{fromCache:false}}),list=()=>[{peer:me,sameTab:true,kind:'viewer',presence:pres},...[...peers].filter(([,p])=>p.on).map(([id,p])=>({peer:id,sameTab:false,kind:'viewer',presence:p.v}))],tellPeers=()=>{for(const f of peerCb)f({peers:list()})};
function status(){const n=links.some(l=>l.ok);if(n&&opened){opened(true);opened=null}if(n!==up){const was=up;up=n;if(was!==null)stateCb?.(n)}}
setInterval(()=>{if(!key)return;const t=Date.now();if(t-lastSay>20000)hello();let ch=false;for(const[id,p]of peers)if(p.on&&t-p.at>150000){p.on=false;ch=true}if(ch)tellPeers()},5000);
const wake=()=>{if(document.visibilityState==='visible'&&key){for(const l of links)l.kick();say('h',{});hello()}};document.addEventListener('visibilitychange',wake);addEventListener('online',wake);addEventListener('pageshow',wake);
addEventListener('pagehide',()=>{for(const l of links)if(l.ok&&l.bye)l.send(l.bye)});
async function join(){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('crownless '+code)));key=await crypto.subtle.importKey('raw',h.slice(0,16),'AES-GCM',false,['encrypt','decrypt']);topic='crownless/v1/'+Array.from(h.slice(16,28),b=>b.toString(16).padStart(2,'0')).join('');const s=owns()?LS.get('crown-doc'):null;doc=s&&s.c===code&&Number.isFinite(s.r)?{r:s.r,v:s.v}:null;
 links=HOSTS.map(link);const p=new Promise(r=>{opened=r;setTimeout(()=>{if(opened===r){opened=null;r(false)}},20000)});for(const l of links)l.open();const byes=setInterval(async()=>{if(!key)return clearInterval(byes);const u=pkt(0x30,str(topic),await seal({k:'b'}));for(const l of links)l.bye=u},4000);return p}
let joined=null;const room={presence:async v=>{pres=v;hello()},onPeers(f){peerCb.push(f);f({peers:list()});return()=>{}},emit:async()=>{},on:()=>()=>{}},
 db={doc:()=>({get:async()=>snap(),set:async v=>{doc={r:(doc?.r||0)+1,v};LS.set('crown-doc',{c:code,...doc});setTimeout(()=>{for(const f of docCb)f(snap())});await say('d',doc);setTimeout(()=>doc&&say('d',doc),1500)},onSnapshot(f){docCb.push(f);setTimeout(()=>f(snap()));return()=>{}}}),collection:()=>({onSnapshot:()=>()=>{}})};
return{
 get code(){return code},get owner(){return owns()},get up(){return up},get byLink(){return!!inUrl()&&!owns()},onstate(f){stateCb=f},link:()=>location.origin+location.pathname+'#'+code,
 make(){this.quit();code=rnd(12);LS.set('crown-room',code);LS.set('crown-own',code);LS.del('crown-doc');history.replaceState(null,'','#'+code)},
 async start(){if(!code)return false;LS.set('crown-room',code);return joined??=join()},
 quit(){if(key)say('b',{}).then(()=>0);const old=links;setTimeout(()=>{for(const l of old)l.close()},400);links=[];key=null;joined=null;up=null;peers=new Map;pres={};doc=null;docCb=[];peerCb=[];LS.del('crown-room');if(owns())LS.del('crown-own');LS.del('crown-doc');code=null;history.replaceState(null,'',location.pathname)},
 use:async n=>n==='db'?db:n==='room'?room:{canEdit:async()=>owns()}}})();
