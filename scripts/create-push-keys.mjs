// Standard Web Crypto key generation for the Web Push provider configuration.
// Keep this file local; it is never included in the client bundle.
import { writeFile } from 'node:fs/promises';
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const privateKey = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d;
await writeFile('.dev.vars', `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\nVAPID_SUBJECT=https://laabaphones.com\n`, { flag: 'wx', mode: 0o600 });
console.log('Push keys saved to .dev.vars (ignored by Git). Add ADMIN_API_URL locally, then upload using wrangler secret bulk .dev.vars. Keep this file private.');
