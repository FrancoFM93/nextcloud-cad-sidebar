import test from 'node:test'
import assert from 'node:assert/strict'
import {deflateRawSync} from 'node:zlib'
import {parseDxf,renderDxf} from '../src/dxf-lite.js'
import {dwgThumbnail} from '../src/dwg-preview.js'
import {iptThumbnail,pngImage} from '../src/ipt-preview.js'
import {lxdsThumbnail,renderLxds} from '../src/lxds-preview.js'

// All samples generated for tests; no customer drawings or proprietary file content.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')
const dxf=(entities)=>Buffer.from(['0','SECTION','2','ENTITIES',...entities,'0','ENDSEC','0','EOF',''].join('\n'))
function canvas(){
 let strokes=0
 const context=new Proxy({stroke(){strokes++}},{get:(o,k)=>o[k]??(()=>{})})
 return {clientWidth:400,getContext:()=>context,get strokes(){return strokes}}
}
globalThis.devicePixelRatio=1
test('DXF line, circle, closed polyline and partial text',()=>{
 const f=dxf(['0','LINE','10','0','20','0','11','100','21','0','0','CIRCLE','10','50','20','50','40','10','0','LWPOLYLINE','70','1','10','0','20','0','10','100','20','0','10','100','20','100','0','TEXT','1','sample'])
 const model=parseDxf(f);assert.equal(model.paths.length,3);assert.deepEqual(model.unsupported,['TEXT'])
 const c=canvas();renderDxf(c,model);assert.equal(c.strokes,3)
})
test('DXF unsupported geometry fails explicitly',()=>assert.throws(()=>parseDxf(dxf(['0','INSERT','2','BLOCK'])),/No supported/))
test('DXF binary fails explicitly',()=>assert.throws(()=>parseDxf(Buffer.from('AutoCAD Binary DXF')),/Binary/))
function dwg(){
 const bytes=Buffer.alloc(128+png.length);bytes.write('AC1032');bytes.writeUInt32LE(32,13)
 Buffer.from([0x1f,0x25,0x6d,0x07,0xd4,0x36,0x28,0x28,0x9d,0x57,0xca,0x3f,0x9d,0x44,0x10,0x2b]).copy(bytes,32)
 bytes[52]=1;bytes[53]=6;bytes.writeUInt32LE(128,54);bytes.writeUInt32LE(png.length,58);png.copy(bytes,128);return bytes
}
test('DWG uses indexed PNG, not arbitrary embedded images',()=>{
 const b=dwg();assert.deepEqual(Buffer.from(dwgThumbnail(b)),png);b[53]=1;assert.equal(dwgThumbnail(b),null)
})
test('PNG rejects invalid or oversized images',()=>{
 assert.ok(pngImage(png));const b=Buffer.from(png);b.writeUInt32BE(100000,16);assert.equal(pngImage(b),null);assert.equal(pngImage(png.subarray(0,20)),null)
})
function emf(){
 const b=Buffer.alloc(108+24+20)
 b.writeUInt32LE(1,0);b.writeUInt32LE(108,4);b.writeInt32LE(100,16);b.writeInt32LE(100,20);b.writeUInt32LE(0x464d4520,40);b.writeUInt32LE(b.length,48);b.writeUInt32LE(3,52)
 b.writeUInt32LE(43,108);b.writeUInt32LE(24,112);b.writeInt32LE(100,124);b.writeInt32LE(100,128)
 b.writeUInt32LE(14,132);b.writeUInt32LE(20,136);return b
}
function crc32(data){let crc=0xffffffff;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
function zip(data,compressed){
 const name=Buffer.from('Model2D/thumbnail.emf'), payload=compressed?deflateRawSync(data):data,method=compressed?8:0
 const l=Buffer.alloc(30),d=Buffer.alloc(46),e=Buffer.alloc(22),crc=crc32(data)
 l.writeUInt32LE(0x04034b50);l.writeUInt16LE(method,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(payload.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(name.length,26)
 const off=l.length+name.length+payload.length
 d.writeUInt32LE(0x02014b50);d.writeUInt16LE(method,10);d.writeUInt32LE(crc,16);d.writeUInt32LE(payload.length,20);d.writeUInt32LE(data.length,24);d.writeUInt16LE(name.length,28)
 e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(d.length+name.length,12);e.writeUInt32LE(off,16)
 return Buffer.concat([l,name,payload,d,name,e])
}
for(const compressed of [false,true])test('LXDS EMF extraction and drawing '+(compressed?'deflated':'stored'),async()=>{
 const data=emf(),bytes=await lxdsThumbnail(zip(data,compressed));assert.deepEqual(Buffer.from(bytes),data);const c=canvas();renderLxds(c,bytes);assert.equal(c.strokes,1)
})
test('LXDS invalid archive and unknown EMF drawing command fail',async()=>{
 await assert.rejects(lxdsThumbnail(Buffer.from('invalid')))
 const b=emf();b.writeUInt32LE(100,108);assert.throws(()=>renderLxds(canvas(),b),/Unsupported EMF/)
})
// Minimal regular-stream CFB with the Inventor SummaryInformation property,
// constructed from scratch solely to exercise chain and property bounds.
function ipt(){
 const ss=512,b=Buffer.alloc(ss*11),h=b.subarray(0,ss),fat=b.subarray(ss,ss*2),dir=b.subarray(ss*2,ss*3),prop=b.subarray(ss*3)
 Buffer.from('d0cf11e0a1b11ae1','hex').copy(h);h.writeUInt16LE(3,26);h.writeUInt16LE(0xfffe,28);h.writeUInt16LE(9,30);h.writeUInt16LE(6,32);h.writeUInt32LE(1,44);h.writeUInt32LE(1,48);h.writeUInt32LE(4096,56);h.writeUInt32LE(0xfffffffe,60);h.writeUInt32LE(0xfffffffe,68)
 h.fill(0xff,76);h.writeUInt32LE(0,76);fat.fill(0xff);fat.writeUInt32LE(0xfffffffd,0);fat.writeUInt32LE(0xfffffffe,4)
 for(let i=2;i<10;i++)fat.writeUInt32LE(i===9?0xfffffffe:i+1,i*4)
 const entry=(o,name,type,start,size)=>{const a=Buffer.from(name+'\0','utf16le');a.copy(dir,o);dir.writeUInt16LE(a.length,o+64);dir[o+66]=type;dir.writeUInt32LE(start,o+116);dir.writeBigUInt64LE(BigInt(size),o+120)}
 entry(0,'Root Entry',5,0xfffffffe,0);entry(128,'\x05Zrxrt4arFafyu34gYa3l3ohgHg',2,2,4096)
 prop.writeUInt16LE(0xfffe,0);prop.writeUInt32LE(1,24);Buffer.from('39de383d8805144cbb3718f4d5dd31c7','hex').copy(prop,28);prop.writeUInt32LE(48,44)
 prop.writeUInt32LE(4096-48,48);prop.writeUInt32LE(1,52);prop.writeUInt32LE(17,56);prop.writeUInt32LE(16,60);prop.writeUInt32LE(71,64);prop.writeUInt32LE(16+png.length,68);png.copy(prop,88)
 return b
}
test('IPT reads exact thumbnail property through CFB chain',()=>assert.deepEqual(Buffer.from(iptThumbnail(ipt())),png))
test('IPT rejects cyclic FAT chain and invalid signature',()=>{
 const b=ipt();b.writeUInt32LE(2,512+2*4);assert.throws(()=>iptThumbnail(b));assert.throws(()=>iptThumbnail(Buffer.from('bad')))
})
