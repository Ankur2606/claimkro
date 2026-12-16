import { productAccess,productError,json } from '@/lib/product/access';
import { addFrame,createSweep } from '@/lib/product/sweeps';
export const dynamic='force-dynamic';
export const maxDuration=60;
/**
 * Open a sweep, and optionally store its first frame in the same request.
 *
 * Every call to this deployment costs about four seconds, so the phone must not
 * make one request to open a sweep and a second to put a photo in it. When the
 * body carries an image, the frame is stored before the sweep id is returned.
 */
export async function POST(request:Request){
 try{
   const access=await productAccess();
   const body=await request.json().catch(()=>null) as {image?:unknown;source?:unknown;name?:unknown;sha256?:unknown;fix?:unknown}|null;
   const sweep=await createSweep(access);
   // The frame has its own id, and the screen needs it to ask for the read. The
   // response used to carry only the sweep id, so a first frame in a new sweep was
   // asked for under the sweep's id, matched no row and came back as a 409 the
   // owner could not act on while the photo sat unread.
   let frameId:string|null=null;
   if(body&&typeof body.image==='string'){
     const frame=await addFrame(access,sweep.id,{image:body.image,source:body.source,name:body.name,sha256:body.sha256,fix:body.fix});
     frameId=frame.id;
   }
   return json(frameId?{...sweep,frameId}:sweep,201);
 }catch(e){return productError(e);}
}
