const {chromium}=require('playwright')
;(async()=>{const c=(await import('@sparticuz/chromium')).default,b=await chromium.launch({executablePath:await c.executablePath(),args:[...c.args.filter(x=>!x.includes('disable-web-security')),'--no-sandbox']})
try{
const p=await b.newPage({deviceScaleFactor:2});p.on('pageerror',e=>process.exitCode=1)
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
for(let id of ['garden','awake']){
 await p.goto('file://'+process.cwd()+'/index.html#'+id)
 await p.waitForSelector('iframe')
 let f=p.frames()[1];await f.waitForSelector(id==='garden'?'#kinds':'#sky',{state:'attached'})
 for(let [width,height] of [[800,718],[1366,768],[390,844],[960,600],[768,648]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(160)
 console.log(id,width,await f.evaluate((id)=>{
 if(id==='garden'){
 size();$('preview').hidden=false;pick(3);manual=100;open=1;draw(2000)
 let q=$('kinds').getBoundingClientRect(),a=$('preview').getBoundingClientRect(),r=innerWidth/2
 if(q.x<r&&q.right>r&&q.top<flowerBase()/H*innerHeight)throw Error('covered')
 return [innerWidth,innerHeight,q.x,q.y,q.width,q.height,a.left,a.bottom]
 }
 resize()
 const l=x=>Array.from({length:33},(_,i)=>({x:x+(i===11?.08:i===12?-.08:0),y:.75,visibility:1,z:0}))
 mode=0;compose([l(.23)],960,540,1000)
 if(Math.abs(people[0].x/W-.5)>.001||Math.abs(people[0].y/H-.51)>.001)throw Error('position')
 cut.width=960;cut.height=540;ctx.fillStyle='#fff';ctx.fillRect(.23*960-8,.75*540-8,16,16);c.clearRect(0,0,W,H);actor()
 if(c.getImageData(W/2,H*.51,1,1).data[3]<180)throw Error('image')
 mode=1;compose([l(.32),l(.65)],960,540,1200)
 if(Math.abs((people[0].x+people[1].x)/W-1)>.001)throw Error('duet')
 return 'center, mask, duet PASS'
 },id))
 }
}
}finally{await b.close()}})()
