import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_DAYS, hashToken, sessionCookieOptions, signSession } from '@/lib/auth/session';

export const dynamic='force-dynamic';
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const headers={'cache-control':'no-store','referrer-policy':'no-referrer'};

export async function GET(request:Request){
  const token=new URL(request.url).searchParams.get('t')??'';
  if(!TOKEN.test(token)) return new Response(null,{status:303,headers:{...headers,location:'/signin'}});
  return new Response(null,{status:303,headers:{...headers,location:`/signin/confirm?t=${token}`}});
}

export async function POST(request:Request){
  const form=await request.formData().catch(()=>null);
  const token=form?.get('t');
  const db=database();
  const fail=()=>new Response(null,{status:303,headers:{...headers,location:'/signin/expired'}});
  if(!db||typeof token!=='string'||!TOKEN.test(token)) return fail();
  const row=await db.loginToken.findUnique({where:{tokenHash:hashToken(token)},select:{id:true,userId:true}});
  if(!row) return fail();
  const maxAge=SESSION_DAYS*86400;
  const session=signSession(row.userId,Date.now()+maxAge*1000);
  if(!session) return fail();
  const now=new Date();
  const used=await db.loginToken.updateMany({where:{id:row.id,usedAt:null,expiresAt:{gt:now}},data:{usedAt:now}});
  if(used.count!==1) return fail();
  const jar=cookies();
  jar.delete(DEMO_COOKIE);
  jar.set(SESSION_COOKIE,session,sessionCookieOptions(maxAge));
  return new Response(null,{status:303,headers:{...headers,location:'/app'}});
}
