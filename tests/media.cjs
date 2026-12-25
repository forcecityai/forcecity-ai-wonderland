const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const buttons=['camera','microphone'].map(device=>({dataset:{device}}));
const els={devices:{querySelectorAll:()=>buttons,addEventListener(){},showModal(){this.open=true},close(){this.open=false}},report:{},environment:{},closeCheck:{},deviceCheck:{}};
let stopped=0,requested=[];
const context={isSecureContext:true,DOMException,frame:{contentWindow:{}},document:{getElementById:id=>els[id]},window:{},location:{protocol:'file:'},navigator:{mediaDevices:{getUserMedia:async c=>{requested.push(c);return {getTracks:()=>[{stop(){stopped++}}]}}}}};
vm.runInNewContext(fs.readFileSync('src/media.js','utf8'),context);
(async()=>{
 els.deviceCheck.onclick();for(const b of buttons)await b.onclick();assert.equal(stopped,2);assert.equal(requested[0].audio,false);assert.equal(requested[1].video,false);
 const child=context.frame.contentWindow;child.parent=context.window;child.addEventListener=()=>{};
 const childNav={mediaDevices:{getUserMedia(){throw Error('should use parent')}}};
 vm.runInNewContext(fs.readFileSync('src/bridge.js','utf8'),{window:child,navigator:childNav,document:{querySelectorAll:()=>[]},DOMException});
 await childNav.mediaDevices.getUserMedia({video:true});assert.equal(requested.length,3);child.__forcecityDispose();assert.equal(stopped,3);
 for(const [code,part] of [['NotAllowedError','拦截'],['NotFoundError','没有找到'],['NotReadableError','无法启动']]){
 context.navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('test',code)};await buttons[0].onclick();assert(els.report.textContent.includes(part))}
 console.log('PASS device isolation, parent request, cleanup, error messages');
})();
