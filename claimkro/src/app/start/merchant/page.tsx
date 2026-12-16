import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { readSession,SESSION_COOKIE } from '@/lib/auth/session';
import { withDatabase } from '@/lib/db';
import { isSampleWorkspace } from '@/lib/shop/workspace';
import { Onboard } from '@/components/product/onboard';
export const dynamic='force-dynamic';
export default async function Merchant(){
 const session=readSession(cookies().get(SESSION_COOKIE)?.value);
 if(!session)redirect('/signin');
 const shop=await withDatabase(db=>db.merchant.findFirst({where:{ownerId:session.userId},orderBy:{createdAt:'asc'},select:{paytmMid:true,_count:{select:{policies:true,payments:true}}}}));
 const sample=isSampleWorkspace(shop?.paytmMid);
 const initial=!shop?'choose':sample?'photos':!shop._count.policies?'policy':!shop._count.payments?'payments':'photos';
 return <Onboard initial={initial} sample={sample}/>;
}
