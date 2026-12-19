// Day and night (js/daylight.js): the light at each game minute, and the clock the map needs.
// The scenes themselves are checked in tests/e2e/daylight.spec.js.
import { test, expect } from '@playwright/test';
import { light, step, PHASES } from '../../js/daylight.js';
import { call, makeWizard, resetLimits } from '../helpers.js';

const lum = c => .3*c[0] + .59*c[1] + .11*c[2];

test('the day runs night, dawn, day, dusk and back to night', () => {
  expect(PHASES).toEqual(['night', 'dawn', 'day', 'dusk']);
  const at = h => light(h*60);
  expect(at(0).phase).toBe('night');
  expect(at(3).phase).toBe('night');
  expect(at(6.5).phase).toBe('dawn');
  expect(at(12).phase).toBe('day');
  expect(at(19).phase).toBe('dusk');
  expect(at(22).phase).toBe('night');
  // by day nothing is tinted; at night everything is darker and bluer
  expect(at(12).tint).toEqual([255, 255, 255]);
  expect(at(0).tint[2]).toBeGreaterThan(at(0).tint[0]);
  expect(lum(at(0).tint)).toBeLessThan(200);
  // a dawn sky is warm at the horizon, a day sky blue at the top, a night sky dark
  expect(at(6.5).sky[4][0]).toBeGreaterThan(at(6.5).sky[4][2]);
  expect(at(12).sky[0][2]).toBeGreaterThan(at(12).sky[0][0] + 100);
  expect(lum(at(0).sky[0])).toBeLessThan(20);
  // stars by night only; lit windows glow brightest by night
  expect(at(0).stars).toBe(1); expect(at(12).stars).toBe(0);
  expect(at(0).glow).toBeGreaterThan(at(12).glow);
});

test('the sun is up by day and the moon by night, each crossing the sky', () => {
  expect(light(12*60).sun).toBeCloseTo(.5);
  expect(light(12*60).moon).toBeNull();
  expect(light(0).moon).toBeCloseTo(.5);
  expect(light(0).sun).toBeNull();
  expect(light(7*60).sun).toBeLessThan(light(15*60).sun);   // rises on one side, sets on the other
});

test('the light changes smoothly, with no jumps between game minutes', () => {
  let prev = light(0), tint = 0, sky = 0;
  for (let m = 1; m <= 1440; m++){
    const L = light(m);
    for (let j = 0; j < 3; j++) tint = Math.max(tint, Math.abs(L.tint[j] - prev.tint[j]));
    for (let b = 0; b < 5; b++) for (let j = 0; j < 3; j++) sky = Math.max(sky, Math.abs(L.sky[b][j] - prev.sky[b][j]));
    prev = L;
  }
  expect(tint).toBeLessThanOrEqual(3);
  expect(sky).toBeLessThanOrEqual(4);
  expect(light(1440)).toEqual(light(0));
  expect(light(-60).phase).toBe(light(23*60).phase);
  // the sky is repainted every ten game minutes
  expect(step(9)).toBe(0); expect(step(10)).toBe(1);
});

test('the world answer carries the game clock, so the map can be lit before a wizard has a tower', async ({request}) => {
  await resetLimits();
  const w = await makeWizard(request);
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.clock).toMatchObject({day_s: 10800});
  expect(Date.parse(world.clock.epoch)).toBeGreaterThan(0);
});
