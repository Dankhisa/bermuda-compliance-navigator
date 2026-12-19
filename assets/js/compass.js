// Preserve the static photograph beneath a temporary, perspective-correct needle.
(async function(){
 const el=document.getElementById('instrument'),still=document.querySelector('.compass img');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:760px)');
 if(reduced.matches || document.hidden || !('filter' in CanvasRenderingContext2D.prototype))return;
 const phone=mobile.matches, dial=new Image(),texture=new Image();
 dial.src='assets/images/dial.webp';
 texture.src='assets/images/needle.webp';
 await Promise.all([dial.decode(),texture.decode(),still.decode(),document.fonts.ready]);
 if(reduced.matches||phone!==mobile.matches||document.hidden||performance.now()>1200||!still.offsetWidth)return;
 // Coordinates are in original photographic pixels, also for the mobile art crop.
 const x=1076,y=267,w=416,h=314,cx=1280.5,cy=410;
 const sx=x-(phone?889:0),sy=y-(phone?66:0);
 const rect=still.getBoundingClientRect(),hero=still.closest('.hero').getBoundingClientRect();
 const W=rect.width,H=rect.height;
 const scale=Math.max(W/still.naturalWidth,H/still.naturalHeight);
 const box=document.createElement('span');
 Object.assign(box.style,{position:'absolute',width:w*scale+'px',height:h*scale+'px',
  left:(rect.left-hero.left+(W-still.naturalWidth*scale)*.5+sx*scale)+'px',
  top:(rect.top-hero.top+(H-still.naturalHeight*scale)*(phone?.5:.48)+sy*scale)+'px'});
 el.append(box);
 function layer(){
   const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2;box.append(canvas);
   const ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,-2*x,-2*y);
   ctx.imageSmoothingQuality='high';return ctx
 }
 function photo(ctx,img){ctx.drawImage(img,x,y,w,h)}
 // Replace only the footprint of the original blade and its cast shadow.
 const base=layer(),mask=layer();
 const patch=new Path2D('M1095 520 L1230 411 Q1253 383 1293 376 L1466 286 L1481 311 L1322 438 L1104 554 Z');
 mask.filter='blur(7px)';mask.fill(patch);mask.canvas.remove();
 photo(base,dial);base.globalCompositeOperation='destination-in';base.drawImage(mask.canvas,x,y,w,h);
 const blade=new Path2D('M1108 525 L1246.4 414.2 Q1251 404 1256 397 L1292 384.6 L1461.7 298.1 L1461.6 300.6 L1311.5 416.7 Q1307 434 1281 441.8 L1267 439.7 L1109 526.5 Z');
 const shadow=layer(),needle=layer(),cap=layer();
 shadow.fillStyle='rgba(0,6,11,.84)';shadow.filter='blur(9px)';shadow.fill(blade);
 needle.clip(blade);photo(needle,texture);
 // Keep the knurled cap and its glint stationary while the bevel turns underneath.
 const pivot=new Path2D('M1255.6 397.1 C1256.5 376.2 1302.6 375.8 1304.2 396.8 L1303.5 407.3 C1300.6 426.5 1257.4 426.8 1255.6 407.8Z');
 cap.clip(pivot);photo(cap,texture);
 const ax=(cx-x)*scale,ay=(cy-y)*scale;
 for(const ctx of [shadow,needle]){ctx.canvas.style.transformOrigin=ax+'px '+ay+'px';ctx.canvas.style.willChange='transform'}
 // H R H^-1 maps the rotation in the inclined dial plane through the camera projection.
 function draw(a,alpha){
  const r=a*Math.PI/180,c=Math.cos(r),s=Math.sin(r),k=.684,d=3600*scale;
  const matrix='matrix3d('+[c,k*s,0,-s/d,-s/k,c,0,(1-c)/(k*d),0,0,1,0,0,0,0,1].join(',')+')';
  needle.canvas.style.transform=matrix;
  shadow.canvas.style.transform='translate('+(6*scale)+'px,'+(12*scale)+'px) '+matrix;
  el.style.opacity=alpha;
  el.dataset.angle=a.toFixed(4);
 }
 let frame,start,finished=false;
 function stop(){
  if(finished)return;
  finished=true;cancelAnimationFrame(frame);el.style.opacity='0';el.replaceChildren();
  reduced.removeEventListener('change',stop);window.removeEventListener('resize',stop);
  document.removeEventListener('visibilitychange',stop);observer.disconnect();
  el.dataset.angle='0';el.dataset.done='yes'
 }
 const observer=new MutationObserver(()=>{if(!el.offsetWidth)stop()});
 observer.observe(document.querySelector('#landing'),{attributes:true,attributeFilter:['class']});
 reduced.addEventListener('change',stop);window.addEventListener('resize',stop);
 document.addEventListener('visibilitychange',stop);
 // Soft release from the exact original pose, then a damped return to north.
 const knots=[[0,0],[440,-3.6],[990,1.42],[1510,-.51],[1980,.16],[2380,-.038],[2800,0]];
 function smooth(v){v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
 function tick(t){
  if(finished)return;
  start??=t;const ms=t-start;
  if(ms>=2800){stop();return}
  const i=knots.findIndex(p=>p[0]>ms),[a,u]=knots[i-1],[b,v]=knots[i];
  draw(u+(v-u)*(.5-.5*Math.cos(Math.PI*(ms-a)/(b-a))),smooth(ms/115)*smooth((2800-ms)/545));
  frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
})().catch(()=>{document.getElementById('instrument').replaceChildren()});
