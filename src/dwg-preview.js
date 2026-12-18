// Extract only the PNG in the DWG preview directory, never arbitrary embedded images.
const sentinel=[0x1f,0x25,0x6d,0x07,0xd4,0x36,0x28,0x28,0x9d,0x57,0xca,0x3f,0x9d,0x44,0x10,0x2b]
const pngMagic=[137,80,78,71,13,10,26,10]
export function dwgThumbnail(bytes){
 if(bytes.length<64||!/^AC10\d\d/.test(String.fromCharCode(...bytes.subarray(0,6))))return null
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const pos=view.getUint32(13,true)
 const match=(offset,signature)=>offset>=0&&offset+signature.length<=bytes.length&&signature.every((v,i)=>bytes[offset+i]===v)
 if(!match(pos,sentinel)||pos+21>bytes.length)return null
 const count=bytes[pos+20];if(count>32||pos+21+count*9>bytes.length)return null
 for(let i=0;i<count;i++){
   const entry=pos+21+9*i;if(bytes[entry]!==6)continue
   const start=view.getUint32(entry+1,true), length=view.getUint32(entry+5,true)
   if(start<pos+21+count*9||length<33||length>5*1024*1024||start+length>bytes.length||!match(start,pngMagic))continue
   const w=view.getUint32(start+16),h=view.getUint32(start+20)
   if(!w||!h||w>4096||h>4096)continue
   return bytes.slice(start,start+length)
 }
 return null
}
