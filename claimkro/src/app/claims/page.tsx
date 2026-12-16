import { notFound, redirect } from 'next/navigation';
import { productAccess, ProductError } from '@/lib/product/access';
import { claimFile, claimSource, latestClaim } from '@/lib/product/claims';
import { ProductClaims } from '@/components/product/claims';
export const dynamic='force-dynamic';
export const metadata={title:'Claim file · ClaimKro'};
export default async function Claims({searchParams}:{searchParams:{id?:string;scan?:string;new?:string}}){
 try{
   const access=await productAccess();
   const sourceId=typeof searchParams.scan==='string'?searchParams.scan:undefined;
   const fileId=typeof searchParams.id==='string'?searchParams.id:undefined;
   const [source,file]=await Promise.all([claimSource(access,sourceId),searchParams.new==='1'?null:fileId?claimFile(access,fileId):latestClaim(access)]);
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   return <ProductClaims shopName={access.shop.name} sample={access.sample} source={source} saved={file} today={today}/>;
 }catch(error){if(error instanceof ProductError){if(error.status===401)redirect('/signin');if(error.status===409)redirect('/start/merchant');if(error.status===404)notFound();}throw error;}
}
