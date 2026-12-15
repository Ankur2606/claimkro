/**
 * Paytm checksum, the real algorithm: a random salt, sha256 over
 * `params|salt`, then AES-128-CBC of `<hash><salt>` with the merchant key
 * truncated to 16 bytes and Paytm's fixed IV.
 *
 * Nothing here is specific to the simulator. When staging credentials arrive,
 * the same function signs requests to https://securestage.paytmpayments.com.
 */
import crypto from 'node:crypto';

const IV = '@@@@&&&&####$$$$';
const SALT_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function randomSalt(len = 4): string {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (const b of bytes) out += SALT_CHARS[b % SALT_CHARS.length];
  return out;
}

export function generateSignature(params: string, key: string, salt = randomSalt()): string {
  const hash = crypto.createHash('sha256').update(`${params}|${salt}`).digest('hex');
  const cipher = crypto.createCipheriv('aes-128-cbc', Buffer.from(key.slice(0, 16)), Buffer.from(IV));
  return Buffer.concat([cipher.update(`${hash}${salt}`, 'utf8'), cipher.final()]).toString('base64');
}

export function verifySignature(params: string, key: string, signature: string): boolean {
  try {
    const decipher = crypto.createDecipheriv('aes-128-cbc', Buffer.from(key.slice(0, 16)), Buffer.from(IV));
    const plain = Buffer.concat([decipher.update(Buffer.from(signature, 'base64')), decipher.final()]).toString('utf8');
    const salt = plain.slice(-4);
    return generateSignature(params, key, salt) === signature;
  } catch {
    return false;
  }
}
