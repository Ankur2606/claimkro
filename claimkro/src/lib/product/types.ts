export type Candidate={code:string;name:string;unitCostPaise:number};
export type ProductLine={
 id:string; name:string; skuCode:string; qty:number; unitCostPaise:number; confidence:number;
 decision:'accept'|'ask'|'excluded'; reason:string; options:Candidate[];
};
export type ProductFrameView={id:string;name:string;source:'sample'|'upload'|'camera'|'video';status:'queued'|'reading'|'done'|'failed';attempts:number;reader:string|null;sha256:string;lines:ProductLine[];imageUrl:string;retryAfter:number|null};
export type ProductRun={
 id:string; status:string; scanId:string|null; createdAt:string;
 frames:ProductFrameView[]; totalPaise:number; questions:number; accepted:number; coverPaise:number|null;
 events:{id:string;frameId:string|null;stage:string;outcome:string;detail:string;createdAt:string}[];
};
export type ProductAnswer={skuCode?:string;qty?:number;exclude?:boolean};
