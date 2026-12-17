// Draws the home-screen icons (a glowing wizard hat on the night sky) with the
// same canvas style as the game, and saves them as PNGs in icons/.
// Run: node tools/icons.mjs
import { chromium } from 'playwright';
const sizes = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-180.png', 180, false], ['maskable-512.png', 512, true]];
const b = await chromium.launch();
for (const [file, n, mask] of sizes){
  const page = await b.newPage({viewport:{width:n, height:n}});
  await page.setContent(`<body style="margin:0;background:#0b0920"><canvas id=c width=${n} height=${n}></canvas><script>
  const c = document.getElementById('c').getContext('2d'), s = ${n}/512, k = ${mask ? .72 : .9};
  const g = c.createLinearGradient(0, 0, 0, ${n}); g.addColorStop(0, '#1d1446'); g.addColorStop(1, '#0b0920'); c.fillStyle = g; c.fillRect(0, 0, ${n}, ${n});
  c.translate(${n}/2, ${n}/2); c.scale(s*k, s*k); c.translate(-256, -256);
  const glow = (x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col.replace('A', a)); q.addColorStop(1, col.replace('A', 0)); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (let i = 0; i < 40; i++){ c.fillStyle = 'rgba(255,255,255,' + (.2 + (i*37 % 10)/20) + ')'; c.fillRect((i*97) % 512, (i*53) % 300, 3, 3); }
  c.globalCompositeOperation = 'lighter'; glow(256, 330, 230, 'rgba(255,177,90,A)', .35); c.globalCompositeOperation = 'source-over';
  // the hat
  const h = c.createLinearGradient(140, 0, 380, 0); h.addColorStop(0, '#7a1f2b'); h.addColorStop(.5, '#c8402e'); h.addColorStop(1, '#7a1f2b');
  c.fillStyle = h; c.beginPath(); c.moveTo(120, 380); c.quadraticCurveTo(220, 250, 250, 120); c.quadraticCurveTo(300, 70, 360, 110); c.quadraticCurveTo(300, 120, 290, 190); c.quadraticCurveTo(310, 300, 392, 380); c.closePath(); c.fill();
  c.fillStyle = '#3d1420'; c.beginPath(); c.ellipse(256, 384, 170, 34, 0, 0, 7); c.fill();
  c.fillStyle = '#c8402e'; c.beginPath(); c.ellipse(256, 376, 160, 26, 0, 0, 7); c.fill();
  // glowing eyes under the brim
  c.fillStyle = '#120e2c'; c.beginPath(); c.ellipse(256, 420, 92, 44, 0, 0, Math.PI); c.fill();
  c.shadowColor = '#ffe9a8'; c.shadowBlur = 24; c.fillStyle = '#ffe9a8';
  c.beginPath(); c.ellipse(220, 420, 13, 10, 0, 0, 7); c.ellipse(292, 420, 13, 10, 0, 0, 7); c.fill(); c.shadowBlur = 0;
  // the star at the tip
  c.globalCompositeOperation = 'lighter'; glow(360, 106, 70, 'rgba(255,211,110,A)', .7); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(360, 82); c.lineTo(372, 106); c.lineTo(360, 130); c.lineTo(348, 106); c.fill();
  </script></body>`);
  await page.waitForTimeout(200);
  await page.locator('#c').screenshot({path:'icons/' + file}); await page.close();
}
await b.close();
console.log('icons written');
