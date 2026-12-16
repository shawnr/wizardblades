// The tests never use the real card. They use this one instead: the test
// database is told to accept it, and the gate test swaps in an envelope sealed with it.
import { webcrypto as crypto } from 'node:crypto';

export const TEST_CARD = 'A[char:cat@L,fx:glow,fx:glow,text:test card@R]B[fx:sparkle,fx:sparkle,item:teacup@L,weapon:ladle@R]';

// js/sealed.js, but sealed with the test card
export async function testSealedJs(){
  const payload = {prod: {url: 'https://prod.invalid', key: 'test'}, staging: {url: 'https://staging.invalid', key: 'test'}};
  const kraw = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(TEST_CARD)));
  const key = await crypto.subtle.importKey('raw', kraw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(payload))));
  return `export const SEALED = '${Buffer.concat([iv, ct]).toString('base64')}';\n`;
}
