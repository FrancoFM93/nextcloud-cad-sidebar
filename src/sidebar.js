import {dwgThumbnail} from './dwg-preview.js'
import {iptThumbnail,pngImage} from './ipt-preview.js'
import {generateUrl} from '@nextcloud/router'
import {lxdsThumbnail, renderLxds} from './lxds-preview.js'
import {getSidebar, registerFileAction, registerSidebarTab, DefaultType} from '@nextcloud/files'
import {parseDxf,renderDxf} from './dxf-lite.js'
import {getRequestToken} from '@nextcloud/auth'
const t=(en,es)=>/^es(?:-|$)/i.test(document.documentElement.lang||navigator.language||'en')?es:en
const ID='cad_sidebar_preview', TAG='cad_sidebar_preview-files-sidebar-tab', LIMIT=25*1024*1024
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M2 4h20v16H2V4zm2 2v12h16V6H4zm2 2h12v8H6V8zm2 2v4h8v-4H8z"/></svg>'
const cad=n=>!!n&&n.type==='file'&&/\.(dwg|dxf|lxds|ipt)$/i.test(n.basename||'')
function urlFor(node){const url=new URL(node.encodedSource,location.href);if(url.origin!==location.origin||!url.pathname.includes('/remote.php/dav/files/'))throw Error(t('Unsupported file URL','Ruta no compatible'));return url.href}
class Preview extends HTMLElement{
 constructor(){super();this._node=null;this._active=false;this.key=''}
 set node(v){this._node=v;this.update()} get node(){return this._node}
 set active(v){this._active=Boolean(v);this.update()} get active(){return this._active}
 connectedCallback(){this.update()} disconnectedCallback(){this.cleanup();this.key=''}
 cleanup(){this.controller?.abort();if(this.blobUrl){URL.revokeObjectURL(this.blobUrl);this.blobUrl=null;}if(this.handler)window.removeEventListener('message',this.handler);clearTimeout(this.timer);this.handler=null;this.replaceChildren()}
 update(){if(!this.isConnected)return;const n=this._node;if(!this._active||!cad(n)){this.cleanup();this.key='';return}
 const key=[n.id,n.basename,n.attributes?.etag,n.mtime?.toString()].join('|');if(key===this.key)return;this.cleanup();this.key=key
 const box=document.createElement('section');box.style.cssText='padding:12px;display:grid;gap:10px;max-width:100%;box-sizing:border-box'
 const status=document.createElement('p');status.textContent=t('Preparing preview…','Preparando vista previa…');status.style.margin='0';status.setAttribute('role','status')
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-label',t('Reference CAD preview','Vista gráfica CAD referencial'));canvas.style.cssText='display:block;width:100%;height:300px;border:0;border-radius:8px;background:#202831'
 const name=document.createElement('strong');name.textContent=n.basename
 const link=document.createElement('a');link.textContent=t('Download original','Descargar original');link.download=n.basename;link.className='button';link.style.textAlign='center'
 const note=document.createElement('small');note.textContent=t('Read-only reference preview. CAD text may be missing. Verify the original before cutting.','Vista referencial de solo lectura. Los textos CAD pueden no aparecer. Verifica el original antes del corte.')
 box.append(canvas,status,name,link,note);this.append(box)
 let url;try{url=urlFor(n);link.href=url}catch{status.textContent=t('Cannot access the file.','No se puede acceder al archivo.');canvas.remove();link.remove();return}
 if(n.size>LIMIT){status.textContent=t('Preview limited to 25 MiB.','Vista previa limitada a 25 MB.');canvas.remove();return}
 const controller=new AbortController();this.controller=controller
 const showImage=(png,alt,caption)=>{
  canvas.remove()
  this.blobUrl=URL.createObjectURL(new Blob([png],{type:'image/png'}))
  const img=document.createElement('img');img.alt=alt;img.src=this.blobUrl;img.style.cssText='width:100%;max-height:300px;object-fit:contain;background:#f0f0f0;border-radius:8px'
  img.onerror=()=>{img.remove();status.textContent=t('Cannot decode the thumbnail.','La miniatura no se puede leer.')}
  box.prepend(img);status.textContent=caption
 }
 const nativeDwg=async()=>{
  if(!/^\d+$/.test(String(n.id)))return null
  try{
   const url=new URL(generateUrl('/core/preview'),location.href)
   url.search=new URLSearchParams({fileId:String(n.id),x:'640',y:'640',a:'1',forceIcon:'0',mimeFallback:'0',c:String(n.attributes?.etag??'')}).toString()
   const r=await fetch(url,{credentials:'same-origin',signal:controller.signal,redirect:'error',cache:'no-store'})
   if(!r.ok||!r.headers.get('content-type')?.startsWith('image/png')||Number(r.headers.get('content-length'))>8*1024*1024)return null
   const read=r.body.getReader(),chunks=[];let total=0
   while(true){const {done,value}=await read.read();if(done)break;total+=value.length;if(total>8*1024*1024){await read.cancel();return null}chunks.push(value)}
   const bytes=new Uint8Array(total);let pos=0;for(const a of chunks){bytes.set(a,pos);pos+=a.length}
   return pngImage(bytes)
  }catch{return null}
 }
 const openCad=()=>{
  if(!/^\d+$/.test(String(n.id)))return
  const a=document.createElement('a');a.className='button';a.textContent=t('Open in CAD Viewer','Abrir en CAD Viewer');a.style.textAlign='center'
  const u=new URL(generateUrl('/apps/cad_viewer/view'),location.href);u.searchParams.set('fileIds',String(n.id));a.href=u.href
  link.before(a)
 }
 let sent=false
 const load=async()=>{
 if(sent)return;sent=true;status.textContent=t('Loading drawing…','Cargando plano…')
 try{const r=await fetch(url,{credentials:'same-origin',headers:{requesttoken:getRequestToken()},signal:controller.signal,redirect:'error',cache:'no-store'})
 if(!r.ok)throw Error('HTTP '+r.status)
 if(Number(r.headers.get('content-length'))>LIMIT)throw Error(t('File too large','Archivo demasiado grande'))
 const reader=r.body.getReader();let total=0;const chunks=[]
 while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMIT){await reader.cancel();throw Error(t('File too large','Archivo demasiado grande'))}chunks.push(value)}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 if(controller.signal.aborted)return
 if(/\.dwg$/i.test(n.basename)){
  const embedded=dwgThumbnail(bytes);const png=embedded?pngImage(embedded):null
  if(png){clearTimeout(this.timer);showImage(png,t('Embedded DWG thumbnail','Miniatura guardada en el DWG'),t('Embedded DWG thumbnail · may be outdated','Miniatura guardada en el DWG · puede no estar actualizada'));return}
  status.textContent=t('Looking for a cached Nextcloud preview…','Buscando miniatura guardada en Nextcloud…')
  const cached=await nativeDwg();if(controller.signal.aborted)return
  clearTimeout(this.timer)
  if(cached){showImage(cached,t('Cached Nextcloud thumbnail','Miniatura guardada en Nextcloud'),t('Cached Nextcloud preview · Read only','Vista previa guardada por Nextcloud · Solo lectura'));return}
  canvas.remove();status.textContent=t('No compatible thumbnail. If CAD Viewer is installed, open the file there once, then return and retry.','No hay miniatura compatible. Si CAD Viewer está instalado, abre el archivo allí una vez y vuelve a intentarlo.');openCad();return
 }
 if(/\.ipt$/i.test(n.basename)){
  const png=iptThumbnail(bytes);clearTimeout(this.timer)
  showImage(png,t('Inventor model thumbnail','Miniatura del modelo Inventor'),t('Embedded IPT thumbnail · Read only','Miniatura IPT guardada · Solo lectura'))
  note.textContent=t('Image saved by Inventor; not an interactive 3D model. It may be outdated. Verify the original before cutting.','Imagen guardada por Inventor; no es un modelo 3D interactivo. Puede no estar actualizada. Verifica el original antes del corte.')
  return
 }
 if(/\.lxds$/i.test(n.basename)){
  const emf=await lxdsThumbnail(bytes);if(controller.signal.aborted)return
  renderLxds(canvas,emf);clearTimeout(this.timer);status.textContent=t('Embedded LXDS thumbnail · Read only','Miniatura LXDS guardada · Solo lectura')
  note.textContent=t('Reference image embedded in LXDS without colors or cutting settings. It may be outdated. Verify the original before cutting.','Vista referencial guardada en el LXDS, sin colores ni parámetros de corte. Puede no estar actualizada. Verifica el original antes del corte.')
  return
 }
 const model=parseDxf(bytes);renderDxf(canvas,model);clearTimeout(this.timer);status.textContent=model.unsupported.length?t('Partial preview · Not displayed: ','Vista parcial · No se muestran: ')+model.unsupported.join(', '):t('Preview · Read only','Vista previa · Solo lectura')
 }catch(e){if(!controller.signal.aborted){status.textContent=t('Could not generate preview: ','No se pudo generar la vista: ')+e.message;canvas.remove();clearTimeout(this.timer)}}
 }
 this.timer=setTimeout(()=>{status.textContent=t('Preview timed out. Close the panel and retry.','La vista previa tardó demasiado. Cierra el panel y vuelve a intentarlo.');controller.abort()},45000)
 load()
 }
}
customElements.define(TAG,Preview)
registerSidebarTab({id:ID,displayName:t('Preview','Vista previa'),iconSvgInline:icon,order:0,tagName:TAG,enabled:({node})=>cad(node)})
registerFileAction({id:ID,displayName:()=> t('Sidebar preview','Vista previa lateral'),iconSvgInline:()=>icon,order:-1000,default:DefaultType.DEFAULT,enabled:({nodes})=>nodes.length===1&&cad(nodes[0]),exec:async({nodes})=>{getSidebar().open(nodes[0],ID);return null}})
