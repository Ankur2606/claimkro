import { productAccess, productError, ProductError, json } from '@/lib/product/access';
import { createClaim } from '@/lib/product/claims';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function POST(request:Request){
 try{
   const access=await productAccess();
   if(Number(request.headers.get('content-length'))>3_100_000)throw new ProductError('Use no more than two resized photos.',413);
   const data=await request.json().catch(()=>null);
   if(!data||typeof data!=='object')throw new ProductError('Enter your claim details as shown in the form.',400);
   return json(await createClaim(access,data),201);
 }catch(e){return productError(e);}
}
