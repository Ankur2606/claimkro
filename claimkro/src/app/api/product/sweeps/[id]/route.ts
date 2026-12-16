import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { addFrame, answerLine, processFrame, removeFrame, saveSweep, sweepView } from '@/lib/product/sweeps';
export const dynamic='force-dynamic';
export const maxDuration=60;
const identifier=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);
export async function GET(_:Request,{params}:{params:{id:string}}){try{return json(await sweepView(await productAccess(),params.id));}catch(e){return productError(e);}}
export async function POST(request:Request,{params}:{params:{id:string}}){
 try{
  const access=await productAccess();
  if(Number(request.headers.get('content-length'))>1_500_000)throw new ProductError('Keep each resized photo under 1.1 MB.',413);
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  if(!body)throw new ProductError('The request could not be read.',400);
  if(body.action==='upload')return json(await addFrame(access,params.id,body),201);
  if(body.action==='save')return json(await saveSweep(access,params.id));
  if(!identifier(body.frameId))throw new ProductError('Choose a valid frame.',400);
  if(body.action==='process'){await processFrame(access,params.id,body.frameId);return json({ok:true});}
  if(body.action==='remove'){await removeFrame(access,params.id,body.frameId);return json({ok:true});}
  if(body.action==='answer'&&identifier(body.lineId)){
   await answerLine(access,params.id,body.frameId,body.lineId,{skuCode:identifier(body.skuCode)?body.skuCode:undefined,qty:typeof body.qty==='number'?body.qty:undefined,exclude:body.exclude===true});return json({ok:true});
  }
  throw new ProductError('Choose a supported sweep action.',400);
 }catch(e){return productError(e);}
}
