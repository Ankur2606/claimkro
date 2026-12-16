import { noStore, productAccess,productError,ProductError } from '@/lib/product/access';
export const dynamic='force-dynamic';
export async function GET(_:Request,{params}:{params:{id:string;photoId:string}}){
 try{
  const {db,shop}=await productAccess();
  const p=await db.productClaimPhoto.findFirst({where:{id:params.photoId,claimId:params.id,claim:{merchantId:shop.id}},select:{image:true}});
  if(!p)throw new ProductError('This loss photo is not in your workspace.',404);
  return new Response(new Uint8Array(p.image),{headers:{...noStore,'content-type':'image/png'}});
 }catch(e){return productError(e);}
}
