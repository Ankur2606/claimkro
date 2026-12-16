import { productAccess,productError,ProductError,noStore } from '@/lib/product/access';
export const dynamic='force-dynamic';
export async function GET(_:Request,{params}:{params:{id:string;frameId:string}}){
 try{
  const {db,shop}=await productAccess();
  const frame=await db.productFrame.findFirst({where:{id:params.frameId,sweepId:params.id,sweep:{merchantId:shop.id}},select:{image:true}});
  if(!frame)throw new ProductError('That frame is not in your workspace.',404);
  return new Response(new Uint8Array(frame.image),{headers:{...noStore,'content-type':'image/png'}});
 }catch(e){return productError(e);}
}
