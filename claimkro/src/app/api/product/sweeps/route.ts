import { productAccess,productError,json } from '@/lib/product/access';
import { createSweep } from '@/lib/product/sweeps';
export const dynamic='force-dynamic';
export async function POST(){try{return json(await createSweep(await productAccess()),201);}catch(e){return productError(e);}}
