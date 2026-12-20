'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SweepRecorder } from '@/lib/voice/recorder';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, CircleAlert, ClipboardList, FileImage, Film, FlaskConical, LoaderCircle, MapPin, Play, Plus, ShieldCheck, Trash2, Volume2 } from 'lucide-react';
import { loadFrame, sha256OfFrame, type LocalFrame } from '@/lib/product/browser-frame';
import { currentFix } from '@/lib/product/geofix';
import { rupees } from '@/lib/money';
import type { ProductFrameView, ProductLine, ProductRun } from '@/lib/product/types';
import s from './product.module.css';
import { TraceTimeline } from './trace';
import { WorkspaceHeader } from './shell';

const samplePhotos=[{name:'Good light',src:'/samples/shelf-good-light.jpg'},{name:'Low light',src:'/samples/shelf-low-light.jpg'},{name:'Not a shelf',src:'/samples/not-a-shelf.jpg'}];
const frameLabel={upload:'Uploaded photo',camera:'Camera photo',sample:'Sample photo',video:'Still from video'};
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

async function request<T>(url:string,body?:Record<string,unknown>):Promise<T>{
 const res=await fetch(url,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data)throw new Error(data?.error??'This step could not be completed. Check your connection and retry.');
 return data as T;
}

// The browser records webm/opus and Sarvam will not take that container: it takes
// wav and mp3. So the clip is decoded and re-written as 16 bit PCM wav here, on the
// phone, rather than shipping a format the provider refuses.
async function toWav(clip: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await clip.arrayBuffer());
    const channels = decoded.numberOfChannels;
    const frames = decoded.length;
    const rate = decoded.sampleRate;
    const buffer = new ArrayBuffer(44 + frames * channels * 2);
    const view = new DataView(buffer);
    const text = (offset: number, value: string) => { for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); };
    text(0, 'RIFF'); view.setUint32(4, 36 + frames * channels * 2, true); text(8, 'WAVE'); text(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * channels * 2, true);
    view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
    text(36, 'data'); view.setUint32(40, frames * channels * 2, true);
    const data = Array.from({ length: channels }, (_, i) => decoded.getChannelData(i));
    let offset = 44;
    for (let frame = 0; frame < frames; frame += 1) {
      for (let channel = 0; channel < channels; channel += 1) {
        const sample = Math.max(-1, Math.min(1, data[channel][frame]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  } finally {
    await ctx.close();
  }
}

// The shop answers out loud in Hinglish, so the number it says arrives as a word
// ("do pack") rather than a digit. Only an answer it actually said is filled in,
// and Confirm is still the owner's tap, never the microphone's.
const HINDI_COUNTS: Record<string, number> = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, che: 6, chhe: 6, cheh: 7, saat: 7, aath: 8, nau: 9, das: 10 };
function readAnswer(text: string, options: { code: string; name: string }[]) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const digits = text.match(/\d{1,4}/);
  let qty: number | null = digits ? Number(digits[0]) : null;
  if (qty === null) {
    for (const w of words) if (HINDI_COUNTS[w]) { qty = HINDI_COUNTS[w]; break; }
  }
  let code: string | null = null;
  let best = 0;
  for (const option of options) {
    const tokens = option.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(t => t.length > 2);
    const hits = tokens.filter(t => words.includes(t)).length;
    if (hits > best) { best = hits; code = option.code; }
  }
  return { qty, code };
}

function Question({frame,line,busy,sample,answer}:{frame:string;line:ProductLine;busy:boolean;sample:boolean;answer:(frame:string,id:string,val:Record<string,unknown>)=>void}){
 const [sku,setSku]=useState(line.options.length===1?line.options[0].code:'');
 const [qty,setQty]=useState(String(line.qty));
 const [listening,setListening]=useState(false),[clipBusy,setClipBusy]=useState(false),[heard,setHeard]=useState(''),[voiceNote,setVoiceNote]=useState('');
 const [clipUrl,setClipUrl]=useState<string|null>(null);
 useEffect(()=>()=>{ if(clipUrl) URL.revokeObjectURL(clipUrl); },[clipUrl]);
 const rec=useRef<SweepRecorder|null>(null);
 useEffect(()=>()=>{ rec.current?.cancel(); rec.current=null; },[]);
 // The screen stays English; the voice speaks the question in Hinglish, because a
 // shopkeeper who reads Hindi should not have to read an English label to answer.
 const speak=async(text:string,fallback:string)=>{
  try{
   const res=await fetch('/api/voice/speak',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text})});
   if(res.ok){
    const blob=await res.blob();
    if(blob.size>0){ const url=URL.createObjectURL(blob); const audio=new Audio(url); audio.onended=()=>URL.revokeObjectURL(url); await audio.play(); return; }
   }
  }catch{ /* fall through to the browser's own voice */ }
  if(typeof window!=='undefined'&&window.speechSynthesis){
   const u=new SpeechSynthesisUtterance(fallback);
   u.lang='hi-IN'; window.speechSynthesis.speak(u);
  }
 };
 const say=(which:'product'|'packs')=>speak(which==='product'?'ये कौनसा प्रोडक्ट है?':'कितने पैक हैं?', which==='product'?'Yeh kaunsa product hai?':'Kitne pack hain?');
 // The register repeats a product across lines, so the same name arrives more
 // than once. Sarvam refuses a keyterm list with duplicates outright, so the
 // list is made unique before it leaves the phone.
 const uniqueKeyterms=(names:string[])=>{
  const seen=new Set<string>(); const out:string[]=[];
  for(const raw of names){
   const name=raw.replace(/\s+/g,' ').trim();
   const key=name.toLowerCase();
   if(!name||seen.has(key)) continue;
   seen.add(key); out.push(name);
   if(out.length>=50) break;
  }
  return out;
 };
 const submitClip=async(clip:Blob)=>{
  setClipBusy(true); setVoiceNote('');
  try{
   const wav=await toWav(clip);
   // The clip is kept in the browser, so playing it back is instant and costs
   // nothing: no second recording, no second call to the provider.
   if(clipUrl) URL.revokeObjectURL(clipUrl);
   setClipUrl(URL.createObjectURL(wav));
   const form=new FormData(); form.append('audio',wav,'clip.wav'); form.append('keyterms',uniqueKeyterms([...line.options.map(o=>o.name),line.name]).join(','));
   const res=await fetch('/api/voice/transcribe',{method:'POST',body:form});
   const data=await res.json().catch(()=>null) as {text?:string;provider?:string;error?:string;configured?:boolean}|null;
   const text=(data?.text??'').trim();
   if(!res.ok||!text){
    // The provider's own words are for the log, never for the shopkeeper.
    if(data?.error) console.warn('voice transcribe failed', data.error);
    setHeard('');
    setVoiceNote(data?.configured===false?'Voice is not set up on this account. Type the answer instead.':'It did not catch that. Try again, or type the answer.');
    return;
   }
   setHeard(text);
   const read=readAnswer(text,line.options);
   if(read.qty!==null) setQty(String(read.qty));
   if(read.code) setSku(read.code);
   setVoiceNote('Filled from what you said. Check it, then Confirm.');
  }catch(err){
   console.warn('voice clip failed', err);
   setVoiceNote('That recording did not go through. Try again, or type the answer.');
  }
  finally{ setClipBusy(false); }
 };
 // The sample shop listens for real now, with the same recorder and the same
 // provider call. This stands in only when the browser has no microphone at all,
 // so the demo never dies on a machine without one, and it says so on screen
 // rather than passing a scripted line off as a transcript.
 const canned=()=>{
  setListening(true);
  window.setTimeout(()=>{
   setListening(false);
   const said='Yeh masoor daal hai do pack';
   const pick=line.options.find(o=>/masoor/i.test(o.name))??line.options[0];
   setHeard(said);
   if(pick)setSku(pick.code);
   setQty('2');
   setVoiceNote('No microphone on this machine, so this sample line is used. On a phone it listens.');
  },1600);
 };
 const toggleMic=async()=>{
  if(listening){ rec.current?.stop(); rec.current=null; setListening(false); return; }
  setVoiceNote('');
  try{
   const r=new SweepRecorder({onClip:(clip)=>{ void submitClip(clip); }});
   await r.start(); rec.current=r; setListening(true);
  }catch(err){
   if(sample){ canned(); return; }
   console.warn('microphone unavailable', err);
   setVoiceNote('The microphone did not open. Allow it for this site, or type the answer.');
  }
 };
 return <div className={s.question}><h3>{line.name}</h3><p className={s.note}>{line.reason}</p>
  <div className={s.voiceRow}>
   <button type="button" className={s.outline} onClick={()=>void toggleMic()} disabled={clipBusy||busy}>{listening?'Listening… tap to stop':'Speak the answer'}</button>
   {clipBusy&&<small className={s.note}>Reading your answer…</small>}
   {heard&&<small className={s.note}>You said: “{heard}”</small>}
   {clipUrl&&<small className={s.note}><button type="button" className={s.outline} onClick={()=>{ const a=new Audio(clipUrl); void a.play().catch(()=>{}); }}>Play what you said</button> this is the recording just taken, not a new listen.</small>}
   {voiceNote&&<small className={s.note}>{voiceNote}</small>}
  </div>
  <form className={s.form} onSubmit={e=>{e.preventDefault();answer(frame,line.id,{skuCode:sku,qty:Number(qty)});}}>
  {line.options.length>1&&<div className={s.askField}>
   <div className={s.askHead}><span>Which product is this?</span><button type="button" className={s.speakBtn} onClick={()=>void say('product')} aria-label="Hear this question in Hindi"><Volume2 size={15}/></button></div>
   <select required aria-label="Which product is this?" value={sku} onChange={e=>setSku(e.target.value)}><option value="">Choose a product</option>{line.options.map(o=><option key={o.code} value={o.code}>{o.name}</option>)}</select>
  </div>}
  <div className={s.askField}>
   <div className={s.askHead}><span>How many packs?</span><button type="button" className={s.speakBtn} onClick={()=>void say('packs')} aria-label="Hear this question in Hindi"><Volume2 size={15}/></button></div>
   <input required type="number" min={1} max={10_000} step={1} aria-label="How many packs?" value={qty} onChange={e=>setQty(e.target.value)}/>
  </div>
  <div className={s.actions}><button className={s.primary} disabled={busy||!sku}>Confirm</button><button type="button" className={s.outline} disabled={busy} onClick={()=>answer(frame,line.id,{exclude:true})}>Leave out</button></div>
 </form></div>;
}

// A line that has been answered stays on the screen, settled, so the step reads
// as done rather than as a control that stopped working. The count above drops
// at the same moment, before the server's copy of the run comes back.
function Answered({entry}:{entry:{name:string;qty:number;excluded:boolean}}){
 return <div className={s.question} data-answered="1">
  <h3>{entry.excluded?'Left out':entry.name}</h3>
  <p className={s.note}><CheckCircle2 size={15} aria-hidden="true"/> {entry.excluded?'Answered: left out of this register':`Answered: ${entry.qty} pack${entry.qty===1?'':'s'} confirmed`}</p>
 </div>;
}

export function ProductSweep({sample,resumeId,shopName,referencePhotos}:{sample:boolean;resumeId:string|null;shopName:string;referencePhotos:{name:string;src:string}[]}){
 const [run,setRun]=useState<ProductRun|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[pending,setPending]=useState(''),[activeId,setActiveId]=useState<string|null>(null);
 const [answered,setAnswered]=useState<Record<string,{frame:string;name:string;qty:number;excluded:boolean}>>({});
 const [loading,setLoading]=useState(Boolean(resumeId));
 const abort=useRef(false),locked=useRef(false),reduce=useReducedMotion();
 const cameraRef=useRef<HTMLInputElement>(null);
 const [cameraNote,setCameraNote]=useState('');
 // A laptop browser ignores `capture` on a file input and opens the file picker,
 // so on a device with a fine pointer the camera runs live inside the frame instead.
 const videoRef=useRef<HTMLVideoElement>(null);
 const [stream,setStream]=useState<MediaStream|null>(null);
 const [camStarting,setCamStarting]=useState(false);
 const [waited,setWaited]=useState(0);
 // Which step the phone shows, one at a time like a booking flow. It follows the
 // sweep forward on its own; the step bar and the back arrow move it by hand.
 const [view,setView]=useState<1|2|3>(1);
 // A slow upload or a cold function used to look like a dead screen. The line
 // under the tiles now counts the seconds it has been waiting.
 useEffect(()=>{
   if(!pending){setWaited(0);return;}
   const started=Date.now();
   const tick=setInterval(()=>setWaited(Math.round((Date.now()-started)/1000)),1000);
   return()=>clearInterval(tick);
 },[pending]);
 /**
  * The camera opens the phone's own camera app.
  *
  * A file input with capture="environment" cannot be refused by the browser, so
  * the button always does something. If nothing comes back in a few seconds the
  * line under it says so in words rather than leaving a button that looks dead.
  */
 const stopLive=()=>{setStream(cur=>{cur?.getTracks().forEach(t=>t.stop());return null;});};
 useEffect(()=>()=>{stream?.getTracks().forEach(t=>t.stop());},[stream]);
 useEffect(()=>{const v=videoRef.current;if(v&&stream){v.srcObject=stream;void v.play().catch(()=>{});}},[stream]);
 const startLive=async()=>{
   if(!navigator.mediaDevices?.getUserMedia){setCameraNote('This browser cannot open the camera on this page. Use Upload to add a photo.');return;}
   setCamStarting(true);setCameraNote('Allow the camera when the browser asks.');
   try{
     const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
     setStream(media);setCameraNote('');
   }catch(e){
     const name=e instanceof DOMException?e.name:'';
     setCameraNote(name==='NotAllowedError'||name==='SecurityError'?'The camera is blocked for this site. Allow it from the camera icon in the address bar and press Take photo again, or use Upload.'
       :name==='NotFoundError'||name==='OverconstrainedError'?'No camera was found on this device. Use Upload to add a photo.'
       :name==='NotReadableError'||name==='AbortError'?'Another app is using the camera. Close it and press Take photo again, or use Upload.'
       :'The camera could not start. Press Take photo again, or use Upload.');
   }finally{setCamStarting(false);}
 };
 const snap=()=>{
   const v=videoRef.current;if(!v||!v.videoWidth){setCameraNote('The camera is still starting. Try again in a moment.');return;}
   const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;
   c.getContext('2d')?.drawImage(v,0,0,c.width,c.height);
   c.toBlob(blob=>{
     if(!blob){setCameraNote('That photo did not save. Try again.');return;}
     const count=(run?.frames.length??0)+1;
     if(count>=5)stopLive();
     void add([{url:URL.createObjectURL(blob),source:'camera',name:`Shelf ${count}`}]);
   },'image/jpeg',0.92);
 };
 const fine=()=>typeof window!=='undefined'&&window.matchMedia('(pointer: fine)').matches;
 const openCamera=()=>{
   if(stream){snap();return;}
   if(fine()){void startLive();return;}
   setCameraNote('Opening the camera…');
   window.setTimeout(()=>setCameraNote(note=>note==='Opening the camera…'?'Nothing came back from the camera. Allow the camera for this site, or use Upload photos.':note),8000);
   cameraRef.current?.click();
 };
 const refresh=async(id:string)=>{const state=await request<ProductRun>(`/api/product/sweeps/${id}`);if(!abort.current)setRun(state);return state;};
 useEffect(()=>{abort.current=false;if(resumeId)refresh(resumeId).catch(e=>setError(e.message)).finally(()=>setLoading(false));return()=>{abort.current=true;};},[resumeId]);
 // The matcher loads a model on first use. Asking for it as the screen opens puts
 // that wait beside the person choosing a photo instead of inside the read. The
 // answer is not waited on, and a deployment with no key answers ok:false.
 useEffect(()=>{void fetch('/api/harness/semantic',{cache:'no-store'}).catch(()=>{});},[]);
 useEffect(()=>{
   if(busy||!run||run.status==='saved'||!run.frames.some(f=>f.status==='reading'))return;
   const interval=setInterval(()=>void refresh(run.id).catch(()=>{}),1700);
   return()=>clearInterval(interval);
 },[busy,run]);
 const endpoint=(id:string)=>`/api/product/sweeps/${id}`;
 async function act(action:()=>Promise<void>){
  if(locked.current)return;locked.current=true;setBusy(true);setError('');
  try{await action();}catch(e){if(!abort.current)setError(e instanceof Error?e.message:'Could not finish this step.');}finally{locked.current=false;if(!abort.current){setBusy(false);setPending('');}}
 }
 async function process(id:string,frameId:string){
  setActiveId(frameId);
  setPending('Reading this frame');
  let done=false;let error:unknown=null;
  const worker=request(endpoint(id),{action:'process',frameId}).catch(e=>{error=e;}).finally(()=>{done=true;});
  for(let i=0;i<90&&!done&&!abort.current;i++){
   await delay(i===0?400:850);
   if(!abort.current)await refresh(id).catch(()=>{});
  }
  await worker;
  if(!abort.current)await refresh(id);
  if(error)throw error;
 }
 async function add(frames:LocalFrame[],andRead=false){
  await act(async()=>{
   if(!frames.length)return;
   let id=run?.id;
   try{
     const limit=5-(run?.frames.length??0);if(frames.length>limit)throw new Error(`You can add ${Math.max(0,limit)} more frames to this sweep.`);
     // One fix for this capture, taken here on the phone. It never blocks the
     // frame: a refused or coarse fix travels as a state and the frame is stored.
     const fix=await currentFix();
     for(const frame of frames){
       setPending(frame.source==='video'?'Extracting one still from the clip':'Preparing frame');
       const image=await loadFrame(frame);
       // The fingerprint is taken here, on the phone, from the bytes about to be
       // sent. The server recomputes it and refuses a frame that does not match.
       const sha256=await sha256OfFrame(image);
       setPending(id?'Storing frame':'Setting up your sweep and storing the first frame');
       // One request for the first frame: opening a sweep and storing a photo in
       // two calls cost the phone two round trips at about four seconds each.
       // The first frame of a new sweep answers with the frame's own id beside the
       // sweep's, because the read is asked for by frame. A sweep opened without
       // one left the photo unread and the screen on an error.
       const stored=await request<{id:string;frameId?:string}>(id?endpoint(id):'/api/product/sweeps',id?{action:'upload',image,sha256,source:frame.source,name:frame.name,fix}:{image,sha256,source:frame.source,name:frame.name,fix});
       const storedFrame=stored.frameId??stored.id;
       if(!id){id=stored.id;history.replaceState(null,'',`/sweep?run=${encodeURIComponent(id)}`);}
       setActiveId(storedFrame);await refresh(id);
       if(andRead)await process(id,storedFrame);
     }
   }finally{frames.filter(f=>f.url.startsWith('blob:')).forEach(f=>URL.revokeObjectURL(f.url));}
  });
 }
 function pick(files:FileList|null,source:'upload'|'camera'|'video'){
  if(!files)return;
  const selected=Array.from(files);if(selected.some(f=>f.size>60_000_000)){setError('Choose files no larger than 60 MB.');return;}
  const frames=selected.map((f,i)=>({url:URL.createObjectURL(f),source,name:`${source==='video'?'Video still':'Shelf'} ${(run?.frames.length??0)+i+1}`}));
  void add(frames);
 }
 async function action(body:Record<string,unknown>){
  if(!run)return;
  await act(async()=>{await request(endpoint(run.id),body);await refresh(run.id);});
 }
 const focus=run?.frames.find(f=>f.id===activeId)??run?.frames.at(-1);
 const finished=run?.status==='saved';
 const pendingFrames=run?.frames.filter(f=>f.status==='queued')??[];
 // A line answered a moment ago is already counted as answered here, so the
 // heading moves on the tap instead of after the next round trip.
 const stillAsking=new Set((run?.frames??[]).flatMap(f=>f.lines.filter(l=>l.decision==='ask').map(l=>l.id)));
 const optimistic=Object.keys(answered).filter(id=>stillAsking.has(id)).length;
 const shownQuestions=Math.max(0,(run?.questions??0)-optimistic);
 const canSave=Boolean(run?.frames.length)&&run?.frames.every(f=>f.status==='done')&&!run?.questions&&Boolean(run?.totalPaise);
 const events=run?.events??[];
 // Which of the three steps the sweep is on, for the step bar under the title.
 const reading=Boolean(run?.frames.some(f=>f.status==='reading'));
 const allLines=(run?.frames??[]).flatMap(f=>f.lines).filter(l=>l.decision!=='excluded');
 const packs=allLines.reduce((n,l)=>n+l.qty,0);
 const products=new Set(allLines.map(l=>l.skuCode||l.name)).size;
 const pricedLines=allLines.filter(l=>l.decision==='accept'&&l.unitCostPaise>0).length;
 const lastFix=run?.frames.at(-1)?.location??null;
 // Each line states a check this sweep actually ran or could not run.
 const photoChecks=[
  {label:'Place',done:Boolean(lastFix?.measured),detail:!run?.shop.enrolled?'No shop point enrolled, so frames are not measured against an address':lastFix?.measured?`${lastFix.distanceToShopM} m from the shop point, fix accurate to ${lastFix.accuracyM} m`:'The phone did not give a usable location for the last frame'},
  {label:'Fingerprint',done:Boolean(run?.frames.length)&&run!.frames.every(f=>Boolean(f.sha256)),detail:'Taken on the phone from the photo sent, and checked again by the server'},
  {label:'Supplier cost',done:pricedLines>0,detail:allLines.length?`${pricedLines} of ${allLines.length} lines have a matched supplier cost`:'Lines are priced only from a matched supplier cost'},
 ];
 // Uploading a frame is still step 1: counting `pending` here flipped the phone to step 2
 // while the frame list (and its progress note) sat hidden on step 1.
 const step=finished?3:run?.frames.some(f=>f.status==='reading'||f.lines.length>0)?2:1;
 useEffect(()=>{setView(step as 1|2|3);},[step]);
 return <div className={`${s.shell} ${s.workspace}`}><WorkspaceHeader active="/sweep"/>
 <main className={`${s.content} ${s.v3SweepMain}`} data-view={view}>
 <div className={s.v3Utop}>
  {view>1?<button type="button" className={s.v3Circle} onClick={()=>setView(v=>Math.max(1,v-1) as 1|2|3)} aria-label="Back to the previous step"><ArrowLeft size={20}/></button>:<Link href="/app" className={s.v3Circle} aria-label="Back to Home"><ArrowLeft size={20}/></Link>}
  <div className={s.v3UtopTitle}><p className={s.eyebrow}>{shopName}{sample?' · Sample workspace':''}</p><h1 className={s.hero}>Shelf sweep</h1></div>
 </div>
 <p className={s.lead}>Add a frame for each distinct shelf. We’ll read the photos and price only the stock with a matched supplier cost.</p>
 <ol className={s.v3Steps} aria-label="Sweep steps">{['Add photos','Reading','Save record'].map((label,i)=><li key={label} aria-current={step===i+1?'step':undefined} data-done={step>i+1?'1':undefined} data-view={view===i+1?'1':undefined}><button type="button" disabled={i+1>step} onClick={()=>setView((i+1) as 1|2|3)}><i>{i+1}</i><span>{label}</span></button></li>)}</ol>
 <div className={s.sweepGrid}><div className={s.sweepCards}><section className={`${s.card} ${s.v3Pane}`} data-pane="1" aria-labelledby="frame-title"><h2 id="frame-title">{finished?'Saved frames':'Add frames'}</h2>
 {!finished&&<><p className={s.note} data-location="pill" role="status">{(()=>{
   const last=run?.frames.at(-1)?.location;
   // Before the first frame there is no run yet, so nothing is known about the
   // shop point; saying "none enrolled" then contradicted the claim file.
   if(!run)return 'Location is checked against your shop point when the first frame is added.';
   if(!run.shop.enrolled)return 'Location off · no shop point enrolled, so frames are not measured against an address.';
   if(!last)return `Location on · ${run.shop.label??'shop point'} · radius ${run.shop.radiusM} m`;
   if(last.measured)return `Location on · ${last.distanceToShopM} m from the shop · fix accurate to ${last.accuracyM} m`;
   return `Location off · ${last.reason==='permission-denied'?'the phone did not share its location':last.reason==='approximate'?'the fix was too coarse to check':last.reason==='stale'?'the position was over a minute old':'no location recorded'}. The sweep still records.`;
 })()}</p><div className={s.v3Finder} data-state={pending||run?.frames.some(f=>f.status==='reading')?'reading':'idle'}>
  {/* eslint-disable-next-line @next/next/no-img-element */}
  {focus?.imageUrl?<img src={focus.imageUrl} alt={`Last frame: ${focus.name}`}/>:null}
  {stream?<video ref={videoRef} className={s.v3Live} autoPlay playsInline muted aria-label="Live camera view"/>:null}
  <div className={s.v3Stamps}><span data-tone="live"><i/>{run?.frames.length?`${run.frames.length} of 5 frames`:'Ready for frame 1'}</span>{run?.shop.enrolled?<span><MapPin size={14}/> Shop point on</span>:null}{stream?<button type="button" className={s.v3CamClose} onClick={stopLive}>Close camera</button>:null}</div>
  <div className={s.v3Corners} aria-hidden="true"><i/><i/><i/><i/></div>
  <div className={s.v3Scan} aria-hidden="true"/>
  <p className={s.v3Hint}>{stream?'Fit one full shelf inside the corners, then press the orange button':focus?`${focus.name} · ${frameLabel[focus.source]}`:'Fit one full shelf inside the corners'}</p>
 </div>
 <div className={s.v3Capture}>
  <label className={s.v3Side}><FileImage size={20}/><span>Upload</span><input type="file" multiple accept="image/*" aria-label="Upload photos" disabled={busy||loading||(run?.frames.length??0)>=5} onChange={e=>{pick(e.target.files,'upload');e.target.value='';}}/></label>
  <button type="button" className={s.v3Shoot} disabled={busy||loading||(run?.frames.length??0)>=5} onClick={openCamera} aria-label={stream?'Capture this shelf':'Take a photo with the camera'} data-live={stream?'1':undefined}><i/><span>{stream?'Capture':camStarting?'Starting…':'Take photo'}</span></button>
  <label className={s.v3Side}><Film size={20}/><span>Video still</span><input type="file" accept="video/*" aria-label="Upload a short clip" disabled={busy||loading||(run?.frames.length??0)>=5} onChange={e=>{pick(e.target.files,'video');e.target.value='';}}/></label>
 </div><input ref={cameraRef} type="file" accept="image/*" capture="environment" className={s.hiddenInput} aria-label="Take a photo" onChange={e=>{setCameraNote('');pick(e.target.files,'camera');e.target.value='';}}/>{cameraNote&&<p className={s.note} role="status">{cameraNote}</p>}<p className={s.note}>Up to 5 frames that do not overlap. A clip contributes one still and is not a video authenticity check.</p></>}
 {sample&&!finished&&<><p className={s.note}><FlaskConical size={14} aria-hidden="true"/> Sample photos run through the same reader. Use non-sensitive photos when testing.</p><div className={s.samples}>{samplePhotos.map(photo=><button className={s.outline} key={photo.src} disabled={busy||loading||(run?.frames.length??0)>=5} onClick={()=>void add([{url:photo.src,name:photo.name,source:'sample'}],true)}>
 {/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo.src} alt=""/>{photo.name}</button>)}</div></>}
 {referencePhotos.length>0&&!finished&&!(run?.frames.length)&&<div className={s.sectionActions}><button type="button" className={s.outline} disabled={busy||loading} onClick={()=>void add(referencePhotos.map(photo=>({name:photo.name,url:photo.src,source:'sample'})))}><FileImage size={17}/> Load all five reference photos</button></div>}
 <div className={s.frames}>{run?.frames.map(f=><article className={s.frame} key={f.id}><div className={s.frameMeta}>{/* eslint-disable-next-line @next/next/no-img-element */}{f.imageUrl?<img src={f.imageUrl} alt={f.name}/>:<span className={s.frameLoading} role="status" aria-label="Loading the frame"/>}<div><b>{f.name}</b><small>{frameLabel[f.source]} · {f.status==='done'?'Read':f.status==='reading'?'Reading':f.status==='failed'?'Needs retry':'Ready to read'}</small></div></div>{!finished&&<div className={s.actions}>{(f.status==='failed'||(f.status==='reading'&&!f.retryAfter))&&f.attempts<3&&<button className={s.outline} disabled={busy} onClick={()=>void act(()=>process(run.id,f.id))}>Retry</button>}{f.status!=='reading'&&<button title="Remove frame" aria-label={`Remove ${f.name}`} className={s.outline} disabled={busy} onClick={()=>void action({action:'remove',frameId:f.id})}><Trash2 size={16}/></button>}</div>}</article>)}{run&&!finished&&run.frames.length<5&&<label className={s.v3AddTile}><Plus size={20}/><span>Add frame</span><input type="file" multiple accept="image/*" aria-label="Add more photos" disabled={busy||loading} onChange={e=>{pick(e.target.files,'upload');e.target.value='';}}/></label>}</div>
 {pendingFrames.length>0&&<button className={`${s.primary} ${s.v3InlineRead}`} style={{marginTop:12}} disabled={busy} onClick={()=>void act(async()=>{for(const f of pendingFrames)await process(run!.id,f.id);})}><Play size={16}/> Read {pendingFrames.length===1?'photo':'photos'}</button>}
 {loading&&<p role="status" className={s.note}>Loading your saved sweep…</p>}{pending&&<p role="status" className={s.note}><span className={s.spinner} aria-hidden="true"/>{pending}… {waited>2?`${waited}s`:null}</p>}{error&&<p role="alert" className={s.notice} style={{marginTop:10}}>{error}</p>}
 </section>
 {run&&run.frames.length>0&&<section className={`${s.card} ${s.v3Read} ${s.v3Pane}`} data-pane="2 3" aria-labelledby="v3-read-title">
  <div className={s.v3ReadHead}><h2 id="v3-read-title">{finished?'Sweep saved':reading?'Reading your photos':run.frames.every(f=>f.status==='done')?'Photos read':'Photos ready to read'}</h2><span className={s.v3Tag} data-tone={finished?'done':reading?'live':shownQuestions?'ask':'idle'}>{finished?'Saved':reading?'In progress':shownQuestions?`${shownQuestions} to answer`:`${run.frames.length} of 5 frames`}</span></div>
  <div className={s.v3Meter} aria-hidden="true">{run.frames.map(f=><b key={f.id} data-status={f.status}/>)}{Array.from({length:Math.max(0,5-run.frames.length)}).map((_,i)=><b key={`empty-${i}`}/>)}</div>
  <div className={s.v3Nums}><div><b>{packs}</b><span>packs counted</span></div><div><b>{products}</b><span>products</span></div><div><b>{pricedLines}</b><span>priced lines</span></div></div>
  <ul className={s.v3Checks}>{photoChecks.map(c=><li key={c.label} data-done={c.done?'1':undefined}><span aria-hidden="true">{c.done?<CheckCircle2 size={15}/>:<CircleAlert size={15}/>}</span><div><b>{c.label}</b><small>{c.detail}</small></div></li>)}</ul>
 </section>}
 {run?.frames.some(f=>f.lines.length>0)&&<section className={`${s.card} ${s.v3Pane}`} data-pane="2 3" id="v3-answers"><p className={s.eyebrow}><ClipboardList size={15}/> Confirmed items</p><h2>{shownQuestions?`${shownQuestions} ${shownQuestions===1?'line needs':'lines need'} your answer`:'Review the counted stock'}</h2>
 {run.frames.filter(f=>f.lines.length).map(f=><div className={s.frameResult} key={f.id}><b>{f.name}</b>{f.lines.filter(l=>l.decision==='ask').map(l=>answered[l.id]?<Answered key={l.id} entry={answered[l.id]}/>:<Question key={l.id} line={l} frame={f.id} busy={busy} sample={sample} answer={(frameId,lineId,val)=>{const option=l.options.find(o=>o.code===val.skuCode);setAnswered(a=>({...a,[lineId]:{frame:frameId,name:option?.name??l.name,qty:Number(val.qty??l.qty),excluded:val.exclude===true}}));void action({action:'answer',frameId,lineId,...val});}}/>)}{Object.entries(answered).filter(([id,e])=>e.frame===f.id&&!f.lines.some(l=>l.id===id)).map(([id,e])=><Answered key={id} entry={e}/>)}
 {f.lines.filter(l=>l.decision==='accept').map(l=><div className={s.row} key={l.id}><span>{l.name} · {l.qty} × {rupees(l.unitCostPaise)}</span><b>{rupees(l.qty*l.unitCostPaise)}</b></div>)}
 {f.lines.some(l=>l.decision==='excluded')&&<details className={s.helper}><summary>{f.lines.filter(l=>l.decision==='excluded').length} excluded</summary>{f.lines.filter(l=>l.decision==='excluded').map(l=><p key={l.id}>{l.name}: {l.reason}</p>)}</details>}</div>)}
 <p className={s.eyebrow} style={{marginTop:16}}>{finished?'Saved register':'Confirmed stock at cost'}</p><p className={s.amount}>{run.accepted?rupees(run.totalPaise):'No value yet'}</p>
 {run.coverPaise!==null&&<p className={s.note}>{rupees(run.coverPaise)} sum insured on file for this sweep.</p>}
 {!finished&&!run.totalPaise&&<p className={s.note}>No purchase-backed costs have been confirmed. <Link href="/start/merchant">Add supplier records</Link> before starting a new read.</p>}
 <div className={s.sectionActions}>{finished?<><Link href="/app" className={s.primary}>Open dashboard <ArrowRight size={16}/></Link><Link href={`/claims?new=1&scan=${encodeURIComponent(run.scanId??'')}`} className={s.outline}>Open claim file</Link><Link href="/transactions" className={s.outline}>View money trail</Link></>:<button className={s.primary} disabled={!canSave||busy} onClick={()=>void action({action:'save'})}>Save stock register <ArrowRight size={16}/></button>}</div>
 </section>}
 </div><section className={`${s.card} ${s.v3Pane}`} data-pane="2" aria-labelledby="trace-title"><p className={s.eyebrow}>Server activity</p><h2 id="trace-title">Sweep trace</h2>
 {focus&&<>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt={`Frame: ${focus.name}`} className={s.activeFrame} src={focus.imageUrl}/><p className={s.note}>{focus.name} · {frameLabel[focus.source]}</p></>}
 <TraceTimeline events={events} frames={(run?.frames??[]).map(f=>({id:f.id,name:f.name}))} sweepId={run?.id??''} emptyAction={<p className={s.note}>The trace starts when your first frame is added. Completed steps appear as the server records them.</p>}/>
 </section></div>
 {view===step&&(finished||pendingFrames.length>0||canSave||reading||pending||shownQuestions)?<div className={s.v3Dock}>{finished?<Link href="/app" className={s.primary}>Open dashboard <ArrowRight size={16}/></Link>
  :pendingFrames.length>0?<button className={s.primary} disabled={busy} onClick={()=>void act(async()=>{for(const f of pendingFrames)await process(run!.id,f.id);})}><Play size={16}/> Read {pendingFrames.length} {pendingFrames.length===1?'photo':'photos'}</button>
  :canSave?<button className={s.primary} disabled={busy} onClick={()=>void action({action:'save'})}>Save stock register <ArrowRight size={16}/></button>
  :reading||pending?<button className={s.primary} disabled><span className={s.spinner} aria-hidden="true"/>{pending||'Reading'}…</button>
  :shownQuestions?<a href="#v3-answers" className={s.primary}>Answer {shownQuestions} {shownQuestions===1?'line':'lines'} <ArrowRight size={16}/></a>
  :null}</div>:null}
 </main></div>;
}
