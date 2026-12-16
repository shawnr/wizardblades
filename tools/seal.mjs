// Seals the database connection details with the card, so only someone who
// rebuilds the card can read them. The keys here are the public (publishable)
// keys, which are safe in a web page; sealing just keeps bots out.
//   PROD_URL=... PROD_KEY=... STAGING_URL=... STAGING_KEY=... node tools/seal.mjs
import { webcrypto as crypto } from 'node:crypto';
import { writeFileSync } from 'node:fs';
//   WB_CARD='A[...]B[...]' is the card string the gate builds (ask Shawn; never commit it)
const CARD = process.env.WB_CARD;
if (!CARD) { console.error('Set WB_CARD to the card string. It is kept out of the repo on purpose.'); process.exit(1); }
const e = process.env;
const payload = {prod:{url:e.PROD_URL, key:e.PROD_KEY}, staging:{url:e.STAGING_URL, key:e.STAGING_KEY}};
const kraw = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CARD)));
const key = await crypto.subtle.importKey('raw', kraw, 'AES-GCM', false, ['encrypt']);
const iv = crypto.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(payload))));
const blob = Buffer.concat([iv, ct]).toString('base64');
writeFileSync(new URL('../js/sealed.js', import.meta.url), `// The committee's sealed envelope. Opened only by a correctly rebuilt card.\n// (Yes, you could try every card. The committee would prefer you didn't, but respects the hustle.)\nexport const SEALED = '${blob}';\n`);
writeFileSync(new URL('../js/public-db.js', import.meta.url), `// Public connection details, for email links opened on a device that hasn't been through the gate.\n// Publishable keys are meant to be public. The database only answers to a Spell of Return or a card.\nexport const PUBLIC_DB = ${JSON.stringify(payload)};\n`);
console.log('sealed', blob.length, 'chars');
