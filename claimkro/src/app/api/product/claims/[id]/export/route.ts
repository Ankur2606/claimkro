import { noStore, productAccess,productError } from '@/lib/product/access';
import { claimFile } from '@/lib/product/claims';
export const dynamic='force-dynamic';
export async function GET(_:Request,{params}:{params:{id:string}}){
 try{
   const access=await productAccess(),claim=await claimFile(access,params.id);
   const rows=await access.db.productClaimPhoto.findMany({where:{claimId:params.id},select:{id:true,image:true}});
   const photos=claim.photos.map(p=>({name:p.name,sha256:p.sha256,contentType:'image/png',base64:rows.find(r=>r.id===p.id)?.image.toString('base64')??null}));
   const payload={...claim,shop:{name:access.shop.name,city:access.shop.city,sample:access.sample},photos,submission:'This file has not been sent to an insurer.'};
   return new Response(JSON.stringify(payload,null,2),{headers:{...noStore,'content-type':'application/json; charset=utf-8','content-disposition':`attachment; filename="ClaimKro-${claim.id}.json"`}});
 }catch(e){return productError(e);}
}
