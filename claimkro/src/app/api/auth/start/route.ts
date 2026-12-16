import { sendSignInLink, mailConfigured } from '@/lib/mail/signin';
import { database } from '@/lib/db';
import { newToken, sessionSigningAvailable } from '@/lib/auth/session';
import { DEMO_EMAIL } from '@/lib/auth/demo';

export const dynamic = 'force-dynamic';
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const headers = { 'cache-control': 'no-store' };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email) || email === DEMO_EMAIL) {
    return Response.json({ error: 'Enter an email address you can open.' }, { status: 400, headers });
  }
  const db = database();
  const origin = process.env.APP_ORIGIN || process.env.URL || (process.env.NODE_ENV !== 'production' ? new URL(request.url).origin : null);
  if (!db || !origin || !mailConfigured() || !sessionSigningAvailable()) {
    return Response.json({ error: 'Email sign-in is not available right now.' }, { status: 503, headers });
  }
  const now=Date.now();
  const { token, hash }=newToken();
  const result=await db.$transaction(async tx=>{
    const hourAgo=new Date(now-60*60_000);
    const recent = await tx.loginToken.count({where:{createdAt:{gte:hourAgo}}});
    if(recent>=20) return null;
    const user=await tx.user.upsert({where:{email},update:{},create:{email,name:email.split('@')[0]},select:{id:true}});
    const last=await tx.loginToken.findFirst({where:{userId:user.id,createdAt:{gte:new Date(now-60_000)}},select:{id:true}});
    if(last) return null;
    return tx.loginToken.create({data:{userId:user.id,tokenHash:hash,expiresAt:new Date(now+15*60_000)},select:{id:true}});
  }, {isolationLevel:'Serializable'}).catch((error: {code?:string})=>{
    if(error.code==='P2034') return null;
    throw error;
  });
  if(!result) return Response.json({error:'Too many requests. Wait a minute and try again.'},{status:429,headers});
  const link = new URL('/signin/confirm',origin);
  link.searchParams.set('t',token);
  const mail=await sendSignInLink(email,link.toString());
  if(!mail.sent){
    // An undelivered token cannot be used. Keep its request in the rate window.
    await db.loginToken.update({where:{id:result.id},data:{expiresAt:new Date(0)}});
    return Response.json({error:'The email could not be sent. Wait a minute and try again.'},{status:503,headers});
  }
  return Response.json({ok:true,emailed:true},{headers});
}
