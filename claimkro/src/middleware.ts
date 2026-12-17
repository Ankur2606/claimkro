import { NextResponse, type NextRequest } from 'next/server';

// Retired paths on this deployment, not aliases for the merchant workspace APIs.
export function middleware(request:NextRequest){
 if(request.nextUrl.pathname==='/proof')return NextResponse.redirect(new URL('/walkthrough',request.url));
 return NextResponse.json({error:'This route was replaced in the standalone workspace.'},{status:410,headers:{'cache-control':'no-store'}});
}
// The paytm order and complete routes are the deployed checkout: the simulator
// behind the payment sheet runs end to end on this build, so they are not
// retired and must not be caught here.
export const config={matcher:['/api/harness/:path*','/api/scans','/api/claims/build','/proof']};
