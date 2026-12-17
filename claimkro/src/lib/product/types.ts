export type Candidate={code:string;name:string;unitCostPaise:number};
export type ProductLine={
 id:string; name:string; skuCode:string; qty:number; unitCostPaise:number; confidence:number;
 decision:'accept'|'ask'|'excluded'; reason:string; options:Candidate[];
};
export type FrameLocation={measured:boolean;distanceToShopM:number|null;accuracyM:number|null;permissionState:string|null;reason:'ok'|'no-fix'|'permission-denied'|'approximate'|'stale'|'no-shop-point'};
export type ProductFrameView={id:string;name:string;source:'sample'|'upload'|'camera'|'video';status:'queued'|'reading'|'done'|'failed';attempts:number;reader:string|null;sha256:string;lines:ProductLine[];imageUrl:string;retryAfter:number|null;location:FrameLocation|null};
export type ProductRun={
 id:string; status:string; scanId:string|null; createdAt:string;
 frames:ProductFrameView[]; totalPaise:number; questions:number; accepted:number; coverPaise:number|null;
 shop:{enrolled:boolean;radiusM:number;label:string|null;method:string};
 events:{id:string;frameId:string|null;stage:string;outcome:string;detail:string;createdAt:string}[];
};
export type ProductAnswer={skuCode?:string;qty?:number;exclude?:boolean};

export type ClaimSource={id:string;date:string;registerPaise:number;coverPaise:number|null;lines:{skuCode:string;name:string;qty:number;unitCostPaise:number;stockValuePaise:number}[]};
export type ProductCheck={label:string;outcome:'pass'|'review'|'not-checked'|'not-measured';detail:string;limit?:string};
export type ProductClaimView={
  id:string;state:'draft'|'needs_review'|'sealed';lossType:string;lossDate:string;estimatePaise:number;coverCeiling:number|null;createdAt:string;sealedAt:string|null;digest:string|null;
  outcome:'paid'|'part'|'rejected'|'open'|null;outcomePaise:number|null;outcomeAt:string|null;outcomeNote:string|null;outcomeRecordedAt:string|null;
  lines:{skuCode:string;name:string;qty:number;unitCostPaise:number;amountPaise:number;claimedQty?:number;photoDamaged?:number}[];
  checks:ProductCheck[];
  summary:{scanId:string;registerPaise:number;coverPaise:number|null;policyNo:string|null;lossVision?:import('./loss-vision').LossVision};
  location:import('./location').ClaimLocation|null;
  photos:{id:string;name:string;sha256:string;imageUrl:string;measured:boolean|null;distanceToShopM:number|null;accuracyM:number|null;permissionState:string|null}[];
};
