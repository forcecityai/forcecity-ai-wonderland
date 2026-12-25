// Scoped media teardown; original experience source remains unmodified.
(function(){
 'use strict';
 let disposed=false;const streams=new Set();
 const devices=navigator.mediaDevices;
 if(devices&&typeof devices.getUserMedia==='function'){
  const original=devices.getUserMedia.bind(devices);
  try { devices.getUserMedia=async function(...args){let broker;try{broker=window.parent.forceCityMedia}catch(e){}
   const stream=await (broker?broker(window,args[0]):original(...args));if(disposed){stream.getTracks().forEach(t=>t.stop());throw new DOMException('Experience closed','AbortError');}streams.add(stream);return stream;}; } catch(e){}
 }
 function dispose(){if(disposed)return;disposed=true;for(const stream of streams){try{stream.getTracks().forEach(t=>t.stop())}catch(e){}}streams.clear();for(const node of document.querySelectorAll('video,audio')){try{node.pause();if(node.srcObject&&node.srcObject.getTracks)node.srcObject.getTracks().forEach(t=>t.stop());}catch(e){}}}
 window.__forcecityDispose=dispose;
 window.addEventListener('message',e=>{if(e.source===window.parent&&e.data&&e.data.type==='forcecity:dispose')dispose();});
 window.addEventListener('pagehide',dispose);
})();
