// Render only the saved Model2D thumbnail from a ZIP-format LXDS.
// No native EMF interpreter, no archive extraction to disk, no external requests.
const MAX_EMF=4*1024*1024, MAX_RECORDS=40000, MAX_POINTS=250000
const bad=()=>{throw Error('Unsupported or damaged LXDS thumbnail')}
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
export async function lxdsThumbnail(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length
 const u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true)
 let e=-1
 for(let p=n-22;p>=Math.max(0,n-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===n){e=p;break}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))bad()
 const count=u16(e+10),len=u32(e+12),start=u32(e+16),end=start+len
 if(count>10000||end!==e||start>e)bad()
 let entry=null,p=start
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)bad()
  const nl=u16(p+28),el=u16(p+30),cl=u16(p+32),next=p+46+nl+el+cl
  if(next>end)bad()
  const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nl))
  if(name.toLowerCase()==='model2d/thumbnail.emf'){
   if(entry)bad()
   entry={name,flags:u16(p+8),method:u16(p+10),crc:u32(p+16),cs:u32(p+20),us:u32(p+24),offset:u32(p+42)}
  }
  p=next
 }
 if(p!==end)bad()
 if(!entry)throw Error('No Model2D EMF thumbnail in LXDS')
 const {flags,method,crc,cs,us,offset:o}=entry
 if(flags&0x41||![0,8].includes(method)||us<108||us>MAX_EMF||cs>MAX_EMF||o+30>start||u32(o)!==0x04034b50)bad()
 const nl=u16(o+26),el=u16(o+28),data=o+30+nl+el
 if(data+cs>start||u16(o+8)!==method||u16(o+6)!==flags||new TextDecoder().decode(bytes.subarray(o+30,o+30+nl))!==entry.name)bad()
 let out
 if(method===0){if(cs!==us)bad();out=bytes.slice(data,data+cs)}
 else{
  if(typeof DecompressionStream!=='function')throw Error('Update your browser to view compressed LXDS files')
  const reader=new Blob([bytes.subarray(data,data+cs)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  out=new Uint8Array(us);let pos=0
  try{while(true){const {done,value}=await reader.read();if(done)break;if(pos+value.length>us){await reader.cancel();bad()}out.set(value,pos);pos+=value.length}}finally{reader.releaseLock()}
  if(pos!==us)bad()
 }
 if(crc32(out)!==crc)bad()
 return out
}
// Subset of MS-EMF: geometry commands only. We intentionally draw in monochrome,
// ignoring GDI colors, styles and fonts; unsupported drawing/state records are rejected.
export function renderLxds(canvas,b){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength), n=b.length
 const u=p=>v.getUint32(p,true),i=p=>v.getInt32(p,true),s=p=>v.getInt16(p,true)
 if(n<108||u(0)!==1||u(4)<88||u(40)!==0x464d4520||u(48)!==n||u(52)>MAX_RECORDS)bad()
 const left=i(8),top=i(12),right=i(16),bottom=i(20),bw=right-left,bh=bottom-top
 if(bw<=0||bh<=0||bw>1e7||bh>1e7)bad()
 const w=Math.max(300,canvas.clientWidth||440),h=300,dpr=Math.min(devicePixelRatio||1,2)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 const c=canvas.getContext('2d');c.scale(dpr,dpr);c.fillStyle='#202831';c.fillRect(0,0,w,h)
 const zoom=Math.min((w-36)/bw,(h-36)/bh)
 const X=x=>w/2+(x-left-bw/2)*zoom,Y=y=>h/2+(y-top-bh/2)*zoom
 c.strokeStyle='#e2f1fa';c.lineWidth=1.5;c.lineJoin='round';c.lineCap='round'
 let current=[0,0],records=0,pts=0,drawn=0,p=0,eof=false
 const styleOnly=new Set([1,18,19,20,21,22,24,25,37,38,39,40,82,95])
 const stroke=()=>{c.stroke();drawn++}
 const move=(q)=>c.moveTo(X(q[0]),Y(q[1]))
 const line=(q)=>c.lineTo(X(q[0]),Y(q[1]))
 for(;p+8<=n;){
  const t=u(p),l=u(p+4),end=p+l
  if(l<8||l%4||end>n||++records>MAX_RECORDS)bad()
  const requireBytes=k=>{if(l<k)bad()}
  if(t===14){requireBytes(20);eof=true;p=end;break}
  if(t===27||t===54){requireBytes(16);const q=[i(p+8),i(p+12)];if(t===54){c.beginPath();move(current);line(q);stroke()}current=q}
  else if([2,3,4,5,6,85,86,87,88,89].includes(t)){
   requireBytes(28)
   const count=u(p+24),short=t>=85,stride=short?4:8,read=short?s:i,kind=short?t-83:t
   if(count<1||(pts+=count)>MAX_POINTS||28+count*stride>l)bad()
   const points=Array.from({length:count},(_,j)=>[read(p+28+j*stride),read(p+28+j*stride+stride/2)])
   const to=kind===5||kind===6,bezier=kind===2||kind===5
   c.beginPath();move(to?current:points[0]);let j=to?0:1
   if(bezier){if((count-j)%3||count-j<3)bad();for(;j<count;j+=3){const a=points[j],b=points[j+1],d=points[j+2];c.bezierCurveTo(X(a[0]),Y(a[1]),X(b[0]),Y(b[1]),X(d[0]),Y(d[1]))}}
   else for(;j<count;j++)line(points[j])
   if(kind===3)c.closePath();stroke()
   if(to)current=points[count-1]
  }else if(t===42||t===43){
   requireBytes(24);const a=i(p+8),b=i(p+12),d=i(p+16),e=i(p+20)
   if(d<a||e<b)bad();c.beginPath()
   if(t===42)c.ellipse(X((a+d)/2),Y((b+e)/2),(d-a)*zoom/2,(e-b)*zoom/2,0,0,Math.PI*2)
   else c.rect(X(a),Y(b),(d-a)*zoom,(e-b)*zoom)
   stroke()
  }else if(!styleOnly.has(t))throw Error('Unsupported EMF record ('+t+')')
  p=end
 }
 if(!eof||p!==n||records!==u(52)||!drawn)bad()
}
