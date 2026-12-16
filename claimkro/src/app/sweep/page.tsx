import { redirect } from 'next/navigation';
import { productAccess, ProductError } from '@/lib/product/access';
import { FIVE_BAY } from '@/lib/product/five-bay-reference';
import { ProductSweep } from '@/components/product/sweep';
export const dynamic='force-dynamic';
export const metadata={title:'Shelf sweep · ClaimKro'};
export default async function Sweep({searchParams}:{searchParams:{run?:string;fresh?:string;reference?:string}}){
 let access;
 try{access=await productAccess();}catch(e){if(e instanceof ProductError){if(e.status===401)redirect('/signin');if(e.status===409)redirect('/start/merchant');}throw e;}
 const resumeId=typeof searchParams.run==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(searchParams.run)?searchParams.run:searchParams.fresh==='1'?null:(await access.db.productSweep.findFirst({where:{merchantId:access.shop.id,status:'open'},orderBy:{createdAt:'desc'},select:{id:true}}))?.id??null;
 return <ProductSweep key={resumeId??'new'} sample={access.sample} resumeId={resumeId} shopName={access.shop.name} referencePhotos={access.sample&&searchParams.reference==='1'?FIVE_BAY.captures.map(c=>({name:c.name,src:c.src})):[]}/>;
}
