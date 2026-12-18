// Read Inventor's specific Summary Information thumbnail (OLE CFB property 17).
// No arbitrary embedded-image search, no model execution or external requests.
const EOC=0xfffffffe,FREE=0xffffffff,MAX=25*1024*1024
const CFB=[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]
const FMT=[0x39,0xde,0x38,0x3d,0x88,0x05,0x14,0x4c,0xbb,0x37,0x18,0xf4,0xd5,0xdd,0x31,0xc7]
const PNG=[137,80,78,71,13,10,26,10]
const eq=(b,p,s)=>p>=0&&p+s.length<=b.length&&s.every((x,i)=>b[p+i]===x)
const fail=()=>{throw Error('Unsupported or damaged Inventor file')}
export function pngImage(bytes){
 if(!eq(bytes,0,PNG)||bytes.length<33||bytes.length>8*1024*1024)return null
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return null
 const w=v.getUint32(16),h=v.getUint32(20)
 if(!w||!h||w>4096||h>4096||w*h>12000000)return null
 let p=8,seenData=false
 while(p+12<=bytes.length){
  const size=v.getUint32(p),t=v.getUint32(p+4)
  if(size>bytes.length-p-12)return null
  if(t===0x49444154)seenData=true
  if(t===0x49454e44)return size===0&&seenData?bytes.slice(0,p+12):null
  p+=12+size
 }
 return null
}
export function iptThumbnail(bytes){
 if(bytes.length<512||bytes.length>MAX||!eq(bytes,0,CFB))fail()
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=p=>v.getUint32(p,true),h=p=>v.getUint16(p,true)
 const major=h(26),shift=h(30)
 if(h(28)!==0xfffe||!((major===3&&shift===9)||(major===4&&shift===12))||h(32)!==6||u(56)!==4096)fail()
 const ss=1<<shift,N=bytes.length/ss-1
 if(!Number.isInteger(N)||N<1)fail()
 const sector=id=>{if(!Number.isInteger(id)||id>=N||id<0)fail();return bytes.subarray((id+1)*ss,(id+2)*ss)}
 const count=u(44),dc=u(72)
 if(!count||count>N||dc>N)fail()
 const ids=[],distinct=new Set(),diffSeen=new Set()
 const add=id=>{if(id!==FREE){if(id>=N||distinct.has(id))fail();distinct.add(id);ids.push(id)}}
 for(let p=76;p<512;p+=4)add(u(p))
 let did=u(68)
 for(let j=0;j<dc;j++){
  if(diffSeen.has(did))fail();diffSeen.add(did)
  const a=sector(did),dv=new DataView(a.buffer,a.byteOffset,a.byteLength)
  for(let p=0;p<ss-4;p+=4)add(dv.getUint32(p,true))
  did=dv.getUint32(ss-4,true)
 }
 if(ids.length!==count||(dc&&did!==EOC))fail()
 const fat=[]
 for(const id of ids){const s=sector(id),d=new DataView(s.buffer,s.byteOffset,s.byteLength);for(let p=0;p<ss;p+=4)fat.push(d.getUint32(p,true))}
 const chain=(id,table,unit,get,size=null,max=MAX)=>{
  if(size!==null&&(!Number.isSafeInteger(size)||size<0||size>max))fail()
  if(size===0)return new Uint8Array()
  const chunks=[],used=new Set();let total=0
  while(id!==EOC){
   if(id>=table.length||used.has(id)||total+unit>max+unit)fail()
   used.add(id);const data=get(id);if(data.length!==unit)fail()
   chunks.push(data);total+=unit;id=table[id]
   if(size!==null&&total>=size){if(id!==EOC)fail();break}
  }
  if(size!==null&&total<size)fail()
  const result=new Uint8Array(size===null?total:size);let p=0
  for(const a of chunks){const part=a.subarray(0,result.length-p);result.set(part,p);p+=part.length}
  return result
 }
 const dir=chain(u(48),fat,ss,sector,null,4*1024*1024)
 let root=null,found=null
 for(let p=0;p+128<=dir.length;p+=128){
  const d=new DataView(dir.buffer,dir.byteOffset+p,128),type=d.getUint8(66),nl=d.getUint16(64,true)
  if(type!==2&&type!==5)continue
  if(nl<2||nl>64||nl%2)fail()
  const name=new TextDecoder('utf-16le').decode(dir.subarray(p,p+nl-2))
  const size=Number(d.getBigUint64(120,true)),start=d.getUint32(116,true)
  if(type===5){if(root)fail();root={size,start}}
  if(type===2&&name==='\x05Zrxrt4arFafyu34gYa3l3ohgHg'){if(found)fail();found={size,start}}
 }
 if(!root||!found)throw Error('Expected Inventor thumbnail stream not found')
 let props
 if(found.size>=4096)props=chain(found.start,fat,ss,sector,found.size,8*1024*1024)
 else{
  const mf=chain(u(60),fat,ss,sector,u(64)*ss,4*1024*1024),m=new DataView(mf.buffer,mf.byteOffset,mf.byteLength),mini=[]
  for(let i=0;i<mf.length;i+=4)mini.push(m.getUint32(i,true))
  const data=chain(root.start,fat,ss,sector,root.size)
  props=chain(found.start,mini,64,id=>data.subarray(id*64,(id+1)*64),found.size,4096)
 }
 const d=new DataView(props.buffer,props.byteOffset,props.byteLength),g=p=>d.getUint32(p,true)
 if(props.length<48||d.getUint16(0,true)!==0xfffe||g(24)>32)fail()
 for(let k=0;k<g(24);k++){
  const p=28+k*20;if(p+20>props.length)fail()
  if(!eq(props,p,FMT))continue
  const sec=g(p+16);if(sec+8>props.length)fail()
  const len=g(sec),cnt=g(sec+4),end=sec+len
  if(end>props.length||len<8||cnt>10000||sec+8+cnt*8>end)fail()
  for(let j=0;j<cnt;j++)if(g(sec+8+j*8)===17){
   const q=sec+g(sec+12+j*8)
   if(q<sec+8+cnt*8||q+20>end||g(q)!==71)fail()
   const size=g(q+4),last=q+8+size
   if(size<12||last>end)fail()
   const png=pngImage(props.subarray(q+24,last))
   if(png)return png
   throw Error('Inventor thumbnail is not a supported PNG')
  }
 }
 throw Error('No embedded Inventor thumbnail')
}
