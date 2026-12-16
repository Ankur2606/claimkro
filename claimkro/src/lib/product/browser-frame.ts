import type { ProductFrameView } from './types';

/**
 * The fingerprint, taken on the phone before the frame leaves it.
 *
 * The bytes hashed are exactly the bytes that go in the request: the base64 body
 * of the data URL. The server recomputes the same digest and refuses a frame that
 * does not match, so the number shown on the screen was produced by the device
 * that took the photo, not by the machine that stored it.
 */
export async function sha256OfFrame(dataUrl:string){
 const comma=dataUrl.indexOf(',');
 const base64=comma>=0?dataUrl.slice(comma+1):dataUrl;
 const binary=atob(base64);
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i+=1)bytes[i]=binary.charCodeAt(i);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

export type LocalFrame={url:string;name:string;source:ProductFrameView['source']};
async function png(image:CanvasImageSource,width:number,height:number){
 if(width<32||height<32)throw new Error('Choose a photo with enough detail to read.');
 for(const bound of [900,760,640,520,420]){
   const ratio=Math.min(1,bound/Math.max(width,height));
   const canvas=document.createElement('canvas');canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
   const ctx=canvas.getContext('2d');if(!ctx)break;
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/png');
   if(data.length<=1_460_000)return data;
 }
 throw new Error('This frame could not be reduced to a readable size.');
}
const mediaOnce=(target:HTMLVideoElement,success:string)=>new Promise<void>((resolve,reject)=>{
 const clean=()=>{clearTimeout(timer);target.removeEventListener(success,ok);target.removeEventListener('error',bad);};
 const ok=()=>{clean();resolve();};const bad=()=>{clean();reject(new Error('This browser could not read the video. Choose an MP4 or upload a photo.'));};
 const timer=setTimeout(bad,8000);
 target.addEventListener(success,ok,{once:true});target.addEventListener('error',bad,{once:true});
});
export async function loadFrame(frame:LocalFrame){
 if(frame.source==='video'){
   const video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;
   try{
     const ready=mediaOnce(video,'loadeddata');video.src=frame.url;await ready;
     if(!Number.isFinite(video.duration)||video.duration<0.2||video.duration>31)throw new Error('Use a clip between 1 and 30 seconds.');
     const seek=mediaOnce(video,'seeked');video.currentTime=video.duration/2;await seek;
     return await png(video,video.videoWidth,video.videoHeight);
   }finally{video.removeAttribute('src');video.load();}
 }
 const image=new Image();image.src=frame.url;
 try{await image.decode();}catch{throw new Error('This image format could not be read. Try a JPEG or PNG.');}
 return png(image,image.naturalWidth,image.naturalHeight);
}
