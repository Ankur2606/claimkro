import { json,productAccess,productError,ProductError } from '@/lib/product/access';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{
 const {db,shop}=await productAccess();
 const body=await request.json().catch(()=>null) as {name?:unknown;city?:unknown}|null;
 const name=typeof body?.name==='string'?body.name.trim():'';
 const city=typeof body?.city==='string'?body.city.trim():'';
 if(name.length<2||name.length>80||city.length<2||city.length>60)throw new ProductError('Enter a shop name and city between 2 and the maximum shown.',400);
 const updated=await db.merchant.update({where:{id:shop.id},data:{name,city},select:{name:true,city:true}});
 return json({ok:true,...updated});
}catch(e){return productError(e);}}
