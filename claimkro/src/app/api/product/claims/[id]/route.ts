import { productAccess, productError, json } from '@/lib/product/access';
import { claimFile, sealClaim } from '@/lib/product/claims';
export const dynamic='force-dynamic';
export async function GET(_:Request,{params}:{params:{id:string}}){try{return json(await claimFile(await productAccess(),params.id));}catch(e){return productError(e);}}
export async function POST(_:Request,{params}:{params:{id:string}}){try{return json(await sealClaim(await productAccess(),params.id));}catch(e){return productError(e);}}
