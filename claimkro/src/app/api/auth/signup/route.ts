export async function POST() {
  return Response.json({error:'Create your account using the link sent to your email.'}, {status:410,headers:{'cache-control':'no-store'}});
}
