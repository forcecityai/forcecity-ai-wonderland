const checkPanel=document.getElementById('devices'),report=document.getElementById('report');
const mediaLabels={camera:'摄像头',microphone:'麦克风'};
const deviceButtons=[...checkPanel.querySelectorAll('[data-device]')];
let checkToken=0;
const policy=document.permissionsPolicy||document.featurePolicy;
function advice(kind,e){
 const label=mediaLabels[kind];
 if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)return '当前打开方式不支持设备访问。请用门店启动器打开本机网页，或使用 HTTPS。';
 if(policy?.allowsFeature?.(kind)===false)return '当前页面的权限策略禁止使用'+label+'。请从独立浏览器窗口打开门店本地地址，避免在聊天或文件预览里运行。';
 if(['NotAllowedError','SecurityError'].includes(e.name))return label+'访问被拦截。检查地址栏左侧的网站设置，允许该设备，再检查 Windows 隐私设置。若是本地文件，请改用门店启动器。';
 if(e.name==='NotFoundError')return '没有找到'+label+'，请检查连接及系统默认设备。';
 if(['NotReadableError','AbortError'].includes(e.name))return label+'无法启动。请关闭占用设备的会议或录制软件，检查系统权限后重试。';
 if(e.name==='OverconstrainedError')return '设备不支持此采集模式，请检查默认设备。';
 return label+'启动失败，请检查连接和浏览器设置。';
}
function present(kind,err){
 report.textContent=advice(kind,err)+' （'+err.name+'）';
 if(!checkPanel.open)checkPanel.showModal();
}
function resetCheck(){++checkToken;deviceButtons.forEach(b=>b.disabled=false)}
checkPanel.addEventListener('close',resetCheck);
document.getElementById('closeCheck').onclick=()=>checkPanel.close();
document.getElementById('deviceCheck').onclick=()=>{
 report.textContent='分别点选设备。测试只确认能否打开，成功后立即关闭，不录制或保存。';
 checkPanel.showModal();
};
document.getElementById('environment').textContent=(location.protocol==='file:'?'本地文件 · 建议使用门店启动器':location.origin)+(window.top!==window?' · 嵌入预览':'');
async function requestDevice(constraints){
 if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('Media unavailable','SecurityError');
 return navigator.mediaDevices.getUserMedia(constraints);
}
for(const button of deviceButtons)button.onclick=async()=>{
 const kind=button.dataset.device,token=++checkToken;
 deviceButtons.forEach(b=>b.disabled=true);
 report.textContent='正在请求'+mediaLabels[kind]+'，请查看地址栏附近的权限提示。';
 try{
  const stream=await requestDevice({video:kind==='camera',audio:kind==='microphone'});
  const track=stream.getTracks()[0];stream.getTracks().forEach(t=>t.stop());
  if(checkPanel.open&&checkToken===token)report.textContent=mediaLabels[kind]+'已成功打开并关闭。'+(track?.label||'')+' 现在可以进入场景。';
 }catch(e){if(checkPanel.open&&checkToken===token)present(kind,e)}
 finally{if(checkToken===token)resetCheck()}
};
window.forceCityMedia=async(source,constraints)=>{
 const owner=frame;
 if(!owner||owner.contentWindow!==source)throw new DOMException('Inactive','AbortError');
 try{
  const stream=await requestDevice(constraints);
  if(frame!==owner){stream.getTracks().forEach(t=>t.stop());throw new DOMException('Closed','AbortError')}
  return stream;
 }catch(e){if(frame===owner&&e.name!=='OverconstrainedError')present(constraints.video?'camera':'microphone',e);throw e}
};
