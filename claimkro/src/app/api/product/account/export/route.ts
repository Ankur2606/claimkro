import { noStore,productAccess,productError } from '@/lib/product/access';
export const dynamic='force-dynamic';
export async function GET(){try{
 const {db,shop,sample}=await productAccess();
 const [record,sweeps,claims]=await Promise.all([
   db.merchant.findUnique({where:{id:shop.id},select:{name:true,city:true,createdAt:true,policies:true,payments:{include:{lines:true}},settlements:true,scans:{select:{id:true,capturedAt:true,status:true,label:true,photoHashes:true,valuation:true,lines:{select:{skuCode:true,shelf:true,qty:true,unitCost:true,confidence:true,held:true}}}}}}),
   db.productSweep.findMany({where:{merchantId:shop.id},select:{id:true,createdAt:true,scanId:true,status:true,frames:{select:{name:true,source:true,sha256:true,status:true,lines:true}},events:{select:{stage:true,outcome:true,detail:true,createdAt:true}}}}),
   db.productClaim.findMany({where:{merchantId:shop.id},select:{id:true,lossType:true,lossDate:true,estimatePaise:true,coverCeiling:true,state:true,lines:true,createdAt:true,sealedAt:true,digest:true,photos:{select:{name:true,sha256:true}}}}),
 ]);
 return new Response(JSON.stringify({record,sweeps,claims,sample,photoFiles:'Open individual photos in the workspace library. This record export does not include image bytes.'},null,2),{headers:{...noStore,'content-type':'application/json; charset=utf-8','content-disposition':'attachment; filename="claimkro-records.json"'}});
}catch(e){return productError(e);}}
