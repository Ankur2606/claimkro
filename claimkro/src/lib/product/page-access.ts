import { redirect } from 'next/navigation';
import { productAccess, ProductError } from './access';
export async function workspacePage(){
 try{return await productAccess();}
 catch(error){if(error instanceof ProductError){if(error.status===401)redirect('/signin');if(error.status===409)redirect('/start/merchant');}throw error;}
}
