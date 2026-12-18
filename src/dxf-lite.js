// Limited, read-only ASCII DXF model-space geometry renderer.
export function parseDxf(bytes) {
 const s=new TextDecoder().decode(bytes)
 if(s.startsWith('AutoCAD Binary DXF'))throw Error('Binary DXF is not supported')
 const a=s.split(/\r?\n/);if(a.length>2000000)throw Error('DXF is too complex')
 const records=[];let section='',r=null,awaitSection=false
 for(let i=0;i+1<a.length;i+=2){
  const k=Number(a[i].trim()),v=a[i+1].trim()
  if(!a[i].trim()||!Number.isInteger(k))throw Error('Unrecognized DXF format')
  if(k===0){if(v==='SECTION'){awaitSection=true;section='';r=null;continue}if(v==='ENDSEC'){section='';r=null;continue}
   if(section==='ENTITIES'||section==='TABLES'){r={type:v,p:[],section};records.push(r)}else r=null
  }else if(awaitSection&&k===2){section=v;awaitSection=false}else if(r)r.p.push([k,v])
 }
 const get=(e,k,d)=>e.p.find(p=>p[0]===k)?.[1]??d
 const num=(e,k,d=NaN)=>Number(get(e,k,d))
 const point=(e,x,y)=>[num(e,x),num(e,y)]
 const paths=[],unsupported=new Set(),hidden=new Set();let points=0
 const add=(p,closed=false)=>{if(p.length<2||p.some(q=>!q.every(Number.isFinite)))throw Error('Invalid geometry');points+=p.length;if(points>400000)throw Error('DXF is too complex');paths.push({p,closed})}
 for(const e of records)if(e.type==='LAYER'&&e.section==='TABLES'&&(num(e,62,7)<0||(num(e,70,0)&1)))hidden.add(get(e,2,''))
 const arc=(x,y,r,a,d)=>{if(![x,y,r,a,d].every(Number.isFinite)||r<=0||Math.abs(d)>Math.PI*2+1e-8)throw Error('Invalid arc');const n=Math.max(2,Math.ceil(Math.abs(d)*180/Math.PI));return Array.from({length:n+1},(_,i)=>[x+r*Math.cos(a+d*i/n),y+r*Math.sin(a+d*i/n)])}
 const poly=(vs,closed)=>{
  if(vs.length<2)return
  const p=[]
  for(let i=0;i<vs.length-(closed?0:1);i++){const a=vs[i],b=vs[(i+1)%vs.length],bul=a[2]||0
   if(!bul){p.push(a.slice(0,2),b.slice(0,2));continue}
   const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);if(!d)continue
   const off=d*(1-bul*bul)/(4*bul),cx=(a[0]+b[0])/2-dy/d*off,cy=(a[1]+b[1])/2+dx/d*off
   p.push(...arc(cx,cy,Math.hypot(a[0]-cx,a[1]-cy),Math.atan2(a[1]-cy,a[0]-cx),4*Math.atan(bul)))
  }if(p.length)add(p,closed)
 }
 const ents=records.filter(e=>e.section==='ENTITIES')
 const skip=e=>num(e,67,0)===1||num(e,60,0)===1||hidden.has(get(e,8,'0'))
 for(let i=0;i<ents.length;i++){
  const e=ents[i],t=e.type
  if(t==='POLYLINE'){
   const vs=[];let invalid=Boolean(num(e,70,0)&(2|4|8|16|32|64))
   while(i+1<ents.length&&ents[i+1].type==='VERTEX'){const v=ents[++i];if(num(v,70,0)&(8|16|32|64|128))invalid=true;vs.push([...point(v,10,20),num(v,42,0)])}
   if(ents[i+1]?.type==='SEQEND')i++
   if(skip(e))continue
   if(invalid||num(e,210,0)!==0||num(e,220,0)!==0||num(e,230,1)!==1){unsupported.add(t);continue}
   poly(vs,Boolean(num(e,70,0)&1));continue
  }
  if(skip(e))continue
  if(['TEXT','MTEXT','DIMENSION','LEADER','MLEADER','ATTRIB','ATTDEF','POINT','VIEWPORT'].includes(t)){unsupported.add(t);continue}
  if(num(e,210,0)!==0||num(e,220,0)!==0||num(e,230,1)!==1){unsupported.add(t+' (3D)');continue}
  if(t==='LINE'){add([point(e,10,20),point(e,11,21)])}
  else if(t==='CIRCLE'||t==='ARC'){const [x,y]=point(e,10,20),r=num(e,40),a=t==='CIRCLE'?0:num(e,50)*Math.PI/180;let d=t==='CIRCLE'?Math.PI*2:num(e,51)*Math.PI/180-a;d=(d%(2*Math.PI)+2*Math.PI)%(2*Math.PI)||2*Math.PI;add(arc(x,y,r,a,d),t==='CIRCLE')}
  else if(t==='LWPOLYLINE'){const vs=[];let p;for(const [k,v] of e.p){if(k===10){p=[Number(v),NaN,0];vs.push(p)}else if(k===20&&p)p[1]=Number(v);else if(k===42&&p)p[2]=Number(v)}poly(vs,Boolean(num(e,70,0)&1))}
  else if(t==='ELLIPSE'){const [x,y]=point(e,10,20),[u,v]=point(e,11,21),ratio=num(e,40),a=num(e,41,0);let d=(num(e,42,2*Math.PI)-a)%(2*Math.PI);if(d<=0)d+=2*Math.PI;add(Array.from({length:Math.ceil(d*180/Math.PI)+1},(_,i,arr)=>{const t=a+d*i/Math.ceil(d*180/Math.PI);return [x+u*Math.cos(t)-v*ratio*Math.sin(t),y+v*Math.cos(t)+u*ratio*Math.sin(t)]}))}
  else unsupported.add(t)
 }
 if(!paths.length)throw Error('No supported 2D geometry in drawing')
 return {paths,unsupported:[...unsupported]}
}
export function renderDxf(canvas,model){
 const w=Math.max(300,canvas.clientWidth||440),h=300,dpr=Math.min(devicePixelRatio||1,2)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 const c=canvas.getContext('2d');c.scale(dpr,dpr);c.fillStyle='#202831';c.fillRect(0,0,w,h)
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
 for(const {p} of model.paths)for(const [x,y] of p){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 const scale=Math.min((w-36)/(maxX-minX||1),(h-36)/(maxY-minY||1))
 if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid drawing extent')
 const mx=minX+(maxX-minX)/2,my=minY+(maxY-minY)/2
 c.strokeStyle='#e2f1fa';c.lineWidth=1.5;c.lineJoin='round';c.lineCap='round'
 for(const {p,closed} of model.paths){c.beginPath();for(let i=0;i<p.length;i++){const [x,y]=p[i];const X=w/2+(x-mx)*scale,Y=h/2-(y-my)*scale;if(i)c.lineTo(X,Y);else c.moveTo(X,Y)}if(closed)c.closePath();c.stroke()}
}
