import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { MIN_RADIUS_M, DEFAULT_RADIUS_M, parseFix, reverseGeocode, measure, type ShopPoint } from '@/lib/product/location';
export const dynamic='force-dynamic';
export const maxDuration=30;

const shopLocation={enrolledLat:true,enrolledLon:true,enrolledAccuracyM:true,enrolledAt:true,addressLabel:true,labelSource:true,labelFetchedAt:true,verificationMethod:true,radiusM:true,pointVersion:true,declaredAddress:true} as const;

/** What the shop's location screen shows. Nothing here is a secret. */
export async function GET(){
 try{
   const {db,shop}=await productAccess();
   const [row,frames]=await Promise.all([
     db.merchant.findUnique({where:{id:shop.id},select:shopLocation}),
     db.productFrame.findMany({where:{sweep:{merchantId:shop.id}},select:{measured:true,insideRadius:true,distanceToShopM:true,permissionState:true}}),
   ]);
   if(!row)throw new ProductError('This workspace is not available.',404);
   return json({...row,enrolledAt:row.enrolledAt?.toISOString()??null,labelFetchedAt:row.labelFetchedAt?.toISOString()??null,
     enrolled:row.enrolledLat!==null&&row.enrolledLon!==null,
     frames:{total:frames.length,measured:frames.filter(f=>f.measured).length,inside:frames.filter(f=>f.insideRadius).length}});
 }catch(e){return productError(e);}
}

/**
 * Enrol the shop's point. One fix, one reverse geocode, cached on the shop row.
 * A refused or coarse fix still saves the typed address: the pack then says the
 * location was not confirmed at the shop, and nothing about the sweep is blocked.
 */
export async function POST(request:Request){
 try{
   const {db,shop}=await productAccess();
   const body=await request.json().catch(()=>null) as {address?:unknown;fix?:unknown;permissionState?:unknown;confirm?:unknown;radiusM?:unknown}|null;
   if(!body)throw new ProductError('The request could not be read.',400);
   const address=typeof body.address==='string'?body.address.trim().slice(0,240):undefined;
   const radiusM=typeof body.radiusM==='number'&&Number.isFinite(body.radiusM)?Math.min(5000,Math.max(MIN_RADIUS_M,Math.round(body.radiusM))):undefined;
   const fix=parseFix(body.fix);
   const now=new Date();
   if(body.confirm===true){
     const updated=await db.merchant.update({where:{id:shop.id},data:{verificationMethod:'owner_confirmed_on_site'},select:shopLocation});
     return json({...updated,enrolledAt:updated.enrolledAt?.toISOString()??null,labelFetchedAt:updated.labelFetchedAt?.toISOString()??null,enrolled:true,confirmed:true});
   }
   if(fix.lat===null||fix.lon===null){
     // No usable fix: the typed address is kept and the method says so plainly.
     const updated=await db.merchant.update({where:{id:shop.id},data:{...(address!==undefined?{declaredAddress:address}:{}),...(radiusM?{radiusM}:{}),verificationMethod:'owner_typed_only'},select:shopLocation});
     return json({...updated,enrolledAt:updated.enrolledAt?.toISOString()??null,labelFetchedAt:updated.labelFetchedAt?.toISOString()??null,enrolled:updated.enrolledLat!==null,placed:false,reason:fix.permissionState==='denied'?'denied':'no-fix'});
   }
   if(fix.accuracyM!==null&&fix.accuracyM>100){
     const updated=await db.merchant.update({where:{id:shop.id},data:{...(address!==undefined?{declaredAddress:address}:{}),verificationMethod:'owner_typed_only'},select:shopLocation});
     return json({...updated,enrolledAt:updated.enrolledAt?.toISOString()??null,labelFetchedAt:updated.labelFetchedAt?.toISOString()??null,enrolled:updated.enrolledLat!==null,placed:false,reason:'coarse',accuracyM:fix.accuracyM});
   }
   const geocoded=await reverseGeocode(fix.lat,fix.lon);
   const updated=await db.merchant.update({where:{id:shop.id},data:{...(address!==undefined?{declaredAddress:address}:{}),enrolledLat:fix.lat,enrolledLon:fix.lon,enrolledAccuracyM:fix.accuracyM,enrolledAt:now,addressLabel:geocoded?.label??null,labelSource:geocoded?.source??null,labelFetchedAt:geocoded?now:null,pointVersion:{increment:1},verificationMethod:'unverified',...(radiusM?{radiusM}:{})},select:shopLocation});
   return json({...updated,enrolledAt:updated.enrolledAt?.toISOString()??null,labelFetchedAt:updated.labelFetchedAt?.toISOString()??null,enrolled:true,placed:true,reason:'placed',accuracyM:fix.accuracyM,label:geocoded?.label??null,source:geocoded?.source??null});
 }catch(e){return productError(e);}
}

/**
 * The owner deletes their location data. The coordinates go, and the frames are
 * marked removed so a later claim says so rather than quietly passing.
 */
export async function DELETE(){
 try{
   const {db,shop}=await productAccess();
   const now=new Date();
   await db.$transaction([
     db.merchant.update({where:{id:shop.id},data:{enrolledLat:null,enrolledLon:null,enrolledAccuracyM:null,enrolledAt:null,addressLabel:null,labelSource:null,labelFetchedAt:null,verificationMethod:'unverified',pointVersion:{increment:1}}}),
     db.productFrame.updateMany({where:{sweep:{merchantId:shop.id}},data:{lat:null,lon:null,accuracyM:null,distanceToShopM:null,insideRadius:null,measured:false,locationRemovedAt:now}}),
   ]);
   return json({removed:true,at:now.toISOString(),radiusM:DEFAULT_RADIUS_M});
 }catch(e){return productError(e);}
}
