import { cookies } from 'next/headers';
import { readSession, SESSION_COOKIE } from '@/lib/auth/session';
import { database } from '@/lib/db';
import { createWorkspace } from '@/lib/shop/workspace';
import { DEMO_EMAIL } from '@/lib/auth/demo';
export const dynamic='force-dynamic';
export const maxDuration=60;
const headers={'cache-control':'no-store'};
export async function POST(request:Request){
 const db=database();
 const session=readSession(cookies().get(SESSION_COOKIE)?.value);
 if(!session) return Response.json({error:'Sign in before setting up a shop.'},{status:401,headers});
 if(!db) return Response.json({error:'The database is not available.'},{status:503,headers});
 const user=await db.user.findUnique({where:{id:session.userId},select:{email:true}});
 if(!user||user.email===DEMO_EMAIL) return Response.json({error:'Use your own email to set up a shop.'},{status:403,headers});
 const body=await request.json().catch(()=>null) as {mode?:unknown;name?:unknown;city?:unknown}|null;
 if(!body||(body.mode!=='sample'&&body.mode!=='own')) return Response.json({error:'Choose sample data or your own shop.'},{status:400,headers});
 const name=typeof body.name==='string'?body.name.trim():'';
 const city=typeof body.city==='string'?body.city.trim():'';
 if(body.mode==='own'&&(!name||name.length>80||!city||city.length>60)) return Response.json({error:'Enter your shop name and city.'},{status:400,headers});
 try{
   const shop=await createWorkspace(db,session.userId,{mode:body.mode,name,city});
   return Response.json({ok:true,sample:shop.sample},{headers});
 }catch(error){
   console.error('onboarding failed',error instanceof Error?error.name:'unknown');
   return Response.json({error:'The shop could not be saved. Please retry.'},{status:503,headers});
 }
}
