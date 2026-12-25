'use strict';
const registry=JSON.parse(document.getElementById('registry').textContent);
const payloadEl=document.getElementById('payload');
let payload=null,active=null,frame=null,loadTicket=0,lastCard=null;
const lobby=document.getElementById('lobby'),stage=document.getElementById('stage'),host=document.getElementById('framehost'),loading=document.getElementById('loading'),gallery=document.getElementById('gallery');
const byId=new Map(registry.map(x=>[x.id,x]));
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const artworks=[];
function create(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function randomSeed(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function dot(ctx,x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
function star(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x-r*2.5,y);ctx.quadraticCurveTo(x-r*.18,y-r*.12,x,y-r*2.5);ctx.quadraticCurveTo(x+r*.18,y-r*.12,x+r*2.5,y);ctx.quadraticCurveTo(x+r*.18,y+r*.12,x,y+r*2.5);ctx.quadraticCurveTo(x-r*.18,y+r*.12,x-r*2.5,y);ctx.fill();}
function makeArt(canvas,type){
 const ctx=canvas.getContext('2d'),rng=randomSeed(type==='tree'?1688:2290);
 if(!ctx)return;
 const particles=Array.from({length:type==='tree'?2300:380},()=>({a:rng()*Math.PI*2,b:rng(),d:rng(),r:rng(),phase:rng()*Math.PI*2}));
 const dots=Array.from({length:75},()=>({x:.35+rng()*.65,y:rng(),r:rng(),phase:rng()*6.28}));
 function render(time){
  let w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<1||h<1)return;
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const t=time*.001;const cx=w*.77,cy=h*.52;
  ctx.globalCompositeOperation='lighter';
  if(type==='tree'){
   dot(ctx,cx,cy,h*.67,'rgba(255,180,85,.14)');dot(ctx,cx,h*.87,h*.43,'rgba(212,182,113,.12)');
   const height=h*.78,base=Math.min(h*.33,w*.25),top=h*.095;
   for(const p of particles){
    const v=p.b,theta=p.a+t*.105,rad=base*Math.pow(v,.89)*(.74+p.d*.26)*(1+.12*Math.sin(v*10*Math.PI));const z=Math.cos(theta);
    const x=cx+Math.sin(theta)*rad,y=top+height*v+z*rad*.17;
    const s=.37+p.r*1.35,blink=.62+.36*Math.sin(t*1.35+p.phase);
    let c=p.d>.986?'#ffd2d6':p.d>.94?'#ffcf70':p.d>.61?'#cbeed2':'#f9dea0';
    ctx.globalAlpha=(.35+(z+1)*.29)*blink;
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,s,0,6.29);ctx.fill();
    if(p.r>.991){ctx.globalAlpha=.55;dot(ctx,x,y,6,'rgba(255,203,133,.8)');}
   }
   ctx.globalAlpha=1;dot(ctx,cx,top,h*.16,'rgba(255,225,145,.43)');star(ctx,cx,top,h*.027,'#fff3c3');
   for(const p of dots){let y=(p.y+t*.018)%1*h;ctx.globalAlpha=.3+p.r*.6;dot(ctx,w*p.x,y,1+p.r*4,'rgba(222,238,255,.5)');}
  }else{
   dot(ctx,cx,cy,h*.72,'rgba(100,78,255,.2)');dot(ctx,cx+w*.05,cy-h*.12,h*.53,'rgba(0,175,240,.15)');
   for(let band=0;band<25;band++){
    const f=band/24,alpha=.08+.12*Math.sin(Math.PI*f),hue=195+f*110;ctx.globalAlpha=1;ctx.strokeStyle='hsla('+hue+',100%,71%,'+alpha+')';ctx.lineWidth=1.25;ctx.beginPath();
    for(let i=0;i<=165;i++){const a=i/165*Math.PI*2,rad=Math.min(w*.24,h*.51)*(.45+f*.54),wave=1+.23*Math.sin(a*5+t*.75+f*3)+.09*Math.sin(a*9-t*.8),x=cx+Math.cos(a)*rad*wave*1.3,y=cy+Math.sin(a)*rad*wave*.68+Math.sin(a*3+t*.28)*h*.105;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}
    ctx.closePath();ctx.stroke();
   }
   for(const p of particles){let a=p.a+t*.11,rad=h*(.15+p.b*.57),x=cx+Math.cos(a)*rad*1.04,y=cy+Math.sin(a)*rad*.62+Math.sin(a*4+t*.5)*h*.06;ctx.globalAlpha=.2+.8*p.r;const hue=185+p.d*130;dot(ctx,x,y,1+p.r*3,'hsla('+hue+',100%,76%,.8)');}
   ctx.globalAlpha=1;dot(ctx,cx,cy,h*.19,'rgba(200,207,255,.38)');dot(ctx,cx,cy,11,'rgba(230,247,255,.8)');star(ctx,cx,cy,3,'#effaff');
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 }
 artworks.push(render);
}
function buildCards(){
 let group,chapter=0
 for(const [i,item] of registry.entries()){
  if(!i||item.chapter!==registry[i-1].chapter){
   group=create('section','chapter')
   group.style.setProperty('--tone',['#99ede1','#ffbc95','#b5b9ff','#ffd99d'][chapter])
   const h=create('h2')
   h.append(create('small','',String(++chapter).padStart(2,'0')),item.chapter)
   group.append(h);gallery.append(group)
  }
  const button=create('button','experience '+item.theme);button.type='button';button.dataset.id=item.id;button.setAttribute('aria-label','进入 '+item.name+'，'+item.interaction);
  const cover=create('div','cover');cover.setAttribute('aria-hidden','true');
  if(item.coverSrc){const img=create('img','cover-img');img.alt='';img.loading='lazy';img.decoding='async';img.src=item.coverSrc;cover.append(img);}
  else if(item.coverData)cover.style.backgroundImage='url("'+item.coverData+'")';
  if(item.art){const canvas=create('canvas');cover.append(canvas);button.append(cover);makeArt(canvas,item.art);}else button.append(cover);
  if(item.id==='garden'){
   const petals=create('div','petals')
   for(let j=0;j<3;j++){
    const bud=create('div','bud')
    for(let k=0;k<12;k++){
     const petal=create('i')
     petal.style.transform='rotate('+k*30+'deg) scale('+(k%2?.79:1)+')'
     bud.append(petal)
    }
    petals.append(bud)
   }
   cover.append(petals)
  }
  if(item.id==='life'){
   const fish=create('img','fish')
   fish.alt='';fish.src=item.sprite;cover.append(fish)
  }
  const content=create('div','card-content');
  button.append(create('span','interaction',item.interaction));content.append(create('strong','card-title',item.name),create('span','card-desc',item.description));
  const arrow=create('span','arrow','→');arrow.setAttribute('aria-hidden','true');button.append(content,arrow);button.addEventListener('click',()=>{lastCard=button;route(item.id)});group.append(button);
 }
 document.getElementById('begin').onclick=()=>gallery.querySelector('.experience').click()
}
let artLoop=null;
function tick(t){if(active||document.hidden){artLoop=null;return;} for(const draw of artworks)draw(t);artLoop=reduceMotion?null:requestAnimationFrame(tick);}
function startArt(){if(artLoop===null&&!active&&!document.hidden){artLoop=requestAnimationFrame(tick);}}
function stopArt(){if(artLoop!==null){cancelAnimationFrame(artLoop);artLoop=null;}}
const travel=document.getElementById('travel'), nextScene=document.getElementById('nextScene')
const following=()=>registry[registry.findIndex(x=>x.id===active)+1]
nextScene.onclick=()=>{
 const next=following()
 document.getElementById('destination').textContent=next?'下一站 · '+next.name:'结束探索，返回大厅？'
 travel.showModal()
}
document.getElementById('stay').onclick=()=>travel.close()
document.getElementById('forward').onclick=()=>{
 const next=following();travel.close()
 if(next)lastCard=gallery.querySelector('[data-id="'+next.id+'"]')
 route(next?.id||null)
}
function disposeFrame(){
 if(travel.open)travel.close()
 document.getElementById('confirm').close()
 if(document.getElementById("devices").open)document.getElementById("devices").close();
 ++loadTicket;
 if(!frame)return;
 try{frame.contentWindow.__forcecityDispose?.();}catch(e){}
 try{frame.contentWindow.postMessage({type:'forcecity:dispose'},'*');}catch(e){}
 frame.remove();frame=null;
}
function decode(text){const raw=atob(text),data=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);return new TextDecoder().decode(data);}
function enter(id){
 if(active===id&&frame)return;
 const item=byId.get(id);if(!item){showLobby();return;}
 stopArt();disposeFrame();active=id;lobby.hidden=true;stage.hidden=false;loading.hidden=false;
 nextScene.textContent=following()?'下一站 →':'结束探索'
 document.getElementById('sceneTitle').textContent=(registry.indexOf(item)+1)+' / '+registry.length+'　'+item.name;document.getElementById('sceneMethod').textContent=item.interaction;
 const ticket=++loadTicket;const f=create('iframe');f.title=item.name;f.allow='camera; microphone; autoplay; fullscreen';f.allowFullscreen=true;f.setAttribute('referrerpolicy','no-referrer');frame=f;
 f.addEventListener('load',()=>{if(ticket===loadTicket)loading.hidden=true;});
 f.addEventListener('error',()=>{if(ticket===loadTicket){loading.hidden=true;}});
 try{
  // Parse the packaged module data only when a scene is opened.
  if(!payload)payload=JSON.parse(payloadEl.textContent);
  if(payload[id])f.srcdoc=decode(payload[id]);else f.src='experiences/'+item.file;
  host.append(f);
 }catch(err){loading.hidden=true;disposeFrame();active=null;stage.hidden=true;lobby.hidden=false;startArt();alert('场景加载失败，请重新打开体验大厅。');}
 document.getElementById('back').focus({preventScroll:true});
}
function showLobby(){
 disposeFrame();active=null;stage.hidden=true;lobby.hidden=false;loading.hidden=true;startArt();
 if(lastCard)lastCard.focus({preventScroll:true});
}
function route(id){
 const target=id?'#'+encodeURIComponent(id):'#';
 if(location.hash!==target){try{history.pushState(null,'',target)}catch(e){location.hash=target}}
 if(id)enter(id);else showLobby();
}
function syncRoute(){const id=location.hash.slice(1);if(byId.has(id))enter(id);else showLobby();}
document.getElementById('back').addEventListener('click',()=>route(null));
document.getElementById('restart').addEventListener('click',()=>document.getElementById('confirm').showModal());
document.getElementById('cancel').addEventListener('click',()=>document.getElementById('confirm').close());
document.getElementById('confirmRestart').addEventListener('click',()=>{document.getElementById('confirm').close();const id=active;disposeFrame();active=null;if(id)enter(id);});
function updateFull(){for(const b of document.querySelectorAll('.fullscreen')){b.innerHTML='<span class="full-icon" aria-hidden="true">⛶</span> '+(document.fullscreenElement?'退出全屏':'全屏');}}
for(const b of document.querySelectorAll('.fullscreen'))b.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){alert('当前浏览器不支持此操作，可尝试按 F11 全屏。');}});
document.addEventListener('fullscreenchange',updateFull);
window.addEventListener('popstate',syncRoute);window.addEventListener('hashchange',syncRoute);window.addEventListener('pagehide',disposeFrame);
window.addEventListener('pageshow',e=>{if(e.persisted)syncRoute()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopArt();else startArt()});
window.addEventListener('resize',()=>{if(reduceMotion&&!active)startArt();});
buildCards();syncRoute();
