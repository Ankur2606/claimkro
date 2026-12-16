import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/auth/session';
import { DEMO_EMAIL } from '@/lib/auth/demo';
import { isSampleWorkspace } from '@/lib/shop/workspace';

export class ProductError extends Error {
  constructor(message:string,public status:number){super(message);}
}
export const noStore={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
export const json=(data:unknown,status=200)=>Response.json(data,{status,headers:noStore});
export function productError(error:unknown){
 if(error instanceof ProductError)return json({error:error.message},error.status);
 // Never hand the browser provider responses, credentials or a database error.
 console.error('ClaimKro product route failed:',error instanceof Error?error.name:'Unknown error');
 return json({error:'This step could not be completed. Try again.'},503);
}
export async function productAccess(){
 const session=readSession(cookies().get(SESSION_COOKIE)?.value);
 if(!session)throw new ProductError('Sign in to open your workspace.',401);
 const db=database();if(!db)throw new ProductError('The database is not available.',503);
 const shop=await db.merchant.findFirst({where:{ownerId:session.userId,owner:{email:{not:DEMO_EMAIL}}},orderBy:{createdAt:'asc'},select:{id:true,name:true,city:true,paytmMid:true,owner:{select:{email:true}}}});
 if(!shop)throw new ProductError('Set up a shop before using this workspace.',409);
 return {db,shop,sample:isSampleWorkspace(shop.paytmMid),session};
}
export type Access=Awaited<ReturnType<typeof productAccess>>;
