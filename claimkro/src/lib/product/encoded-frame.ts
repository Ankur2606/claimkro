import {createHash} from 'node:crypto';
import {ProductError} from './access';
const PREFIX=Buffer.from('89504e470d0a1a0a','hex');
const MAX_IMAGE=1_100_000;

export function parseEncodedFrame(input:unknown){
 const data=typeof input==='string'?input:'';
 if(data.length>Math.ceil(MAX_IMAGE/3)*4+30||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(data))throw new ProductError('The frame must be a PNG under 1.1 MB after resizing.',400);
 const image=Buffer.from(data.slice(22),'base64');
 if(image.length<64||image.length>MAX_IMAGE||!image.subarray(0,8).equals(PREFIX)||image.toString('ascii',12,16)!=='IHDR')throw new ProductError('This frame is not a valid PNG.',400);
 const w=image.readUInt32BE(16),h=image.readUInt32BE(20);
 if(w<32||h<32||w>1000||h>1000)throw new ProductError('The resized image must be between 32 and 1,000 pixels on each side.',400);
 const sha256=createHash('sha256').update(image).digest('hex');
 return {image,sha256,w,h};
}
