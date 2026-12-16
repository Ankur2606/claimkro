import { NextResponse, type NextRequest } from 'next/server';

// Retired paths on this deployment, not aliases for the merchant workspace APIs.
export function middleware(request:NextRequest){
 if(request.nextUrl.pathname==='/proof')return NextResponse.redirect(new URL('/walkthrough',request.url));
 return NextResponse.json({error:'This route was replaced in the standalone workspace.'},{status:410,headers:{'cache-control':'no-store'}});
}
export const config={matcher:['/api/harness/:path*','/api/scans','/api/claims/build','/api/voice/:path*','/api/paytm/:path*','/proof']};
