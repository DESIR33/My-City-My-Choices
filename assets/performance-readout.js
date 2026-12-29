// Optional frame-rate overlay for judging picture changes on a real computer.
// `lowest` is the worst full second since the readout was turned on.
export function createFrameStats({recent=5,warmup=3}={}){
 let frames=[],recentTime=0,second=[],secondTime=0,lowest=Infinity,total=0,skipped=0;
 function reset(){frames=[];recentTime=0;second=[];secondTime=0;lowest=Infinity;total=0;skipped=0;}
 function push(dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  // A hidden or sleeping tab is a gap, not a slow frame.
  if(dt>1){second=[];secondTime=0;return;}
  if(skipped<warmup){skipped+=dt;return;}
  total+=dt;frames.push(dt);recentTime+=dt;while(recentTime>recent&&frames.length>1)recentTime-=frames.shift();
  second.push(dt);secondTime+=dt;while(secondTime-second[0]>=1)secondTime-=second.shift();
  if(secondTime>=1)lowest=Math.min(lowest,second.length/secondTime);
 }
 return {push,reset,snapshot:()=>({fps:recentTime?frames.length/recentTime:0,slowestMs:frames.length?Math.max(...frames)*1000:0,lowest:Number.isFinite(lowest)?lowest:0,seconds:total})};
}
export function createPerformanceReadout({document,renderer,quality=()=>''}){
 const stats=createFrameStats();let element=null,clock=0;
 function set(on){
  if(!!element===!!on)return;stats.reset();clock=0;
  if(!on){element.remove();element=null;return;}
  element=document.createElement('div');element.id='performanceReadout';element.setAttribute('aria-hidden','true');
  element.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;padding:8px 14px;border-radius:12px;background:#07120ed9;color:#e9f3ea;font:600 13px/1.5 ui-monospace,Menlo,monospace;white-space:pre;text-align:center';
  element.textContent='Measuring…';document.body.append(element);
 }
 function update(dt){
  if(!element)return;stats.push(dt);clock+=dt;if(clock<.5)return;clock=0;
  const s=stats.snapshot(),r=renderer.info.render,c=renderer.domElement;if(!s.seconds)return;
  const time=Math.floor(s.seconds/60)+':'+String(Math.floor(s.seconds%60)).padStart(2,'0');
  element.textContent=`${Math.round(s.fps)} fps   lowest second ${Math.round(s.lowest)}   slowest frame ${Math.round(s.slowestMs)} ms   ${time}\n${r.calls} draws   ${(r.triangles/1e6).toFixed(2)}M triangles   ${c.width}×${c.height}   ${quality()}`;
 }
 return {set,update,get visible(){return !!element;}};
}
