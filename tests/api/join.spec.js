// Joining the Reaches: the card check, names, looks, and the Spell of Return.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, CARD, LOOK, sql, resetLimits, newIp, newEmail } from '../helpers.js';

test.beforeEach(() => resetLimits());

test('a wrong card is refused', async ({request}) => {
  const r = await rpc(request, 'wb_join', {email: newEmail(), card: CARD.replace('teacup', 'hourglass'), name: 'Nope', look: LOOK});
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/card does not match/);
});

test('joining returns a four-word spell and writes the chronicle', async ({request}) => {
  const w = await makeWizard(request, 'Gwendolyn the Damp');
  expect(w.spell.split(' ')).toHaveLength(4);
  const [row] = await sql('select name, look, spell_hash from wb.wizards where id = $1', [w.id]);
  expect(row.name).toBe('Gwendolyn the Damp');
  expect(row.look).toEqual(LOOK);
  expect(row.spell_hash).not.toContain(w.spell.split(' ')[0]);   // only a hash is kept
  const chron = await sql(`select text from wb.chronicle where kind = 'join' order by id desc limit 1`);
  expect(chron[0].text).toContain('Gwendolyn the Damp');
});

test('every wizard needs a name, trimmed and capped', async ({request}) => {
  expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: '   ', look: LOOK})).error).toMatch(/needs a name/);
  const w = await makeWizard(request, '  ' + 'x'.repeat(60) + '  ');
  expect(w.id).toBeTruthy();
  const [row] = await sql('select name from wb.wizards where id = $1', [w.id]);
  expect(row.name).toHaveLength(40);
});

test('only real looks can be made', async ({request}) => {
  for (const bad of [{...LOOK, school: 'necromancy'}, {...LOOK, hat: 'baseball'}, {...LOOK, beard: undefined}, {}]){
    expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Odd', look: bad})).error).toMatch(/cannot be made/);
  }
  // extra keys are dropped, not stored
  const w = await call(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Tidy', look: {...LOOK, evil: '<script>'}});
  const [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look).toEqual(LOOK);
});

test('the spell works with any spacing and case', async ({request}) => {
  const w = await makeWizard(request, 'Spacey');
  const messy = '  ' + w.spell.toUpperCase().split(' ').join('   ') + ' ';
  const me = await call(request, 'wb_me', {spell: messy});
  expect(me.name).toBe('Spacey');
  expect(me.tower).toBeNull();
  expect(me.email).toMatchObject({confirmed: false});   // the maker's address, waiting for its crow
});

test('a wrong spell opens no door, and too many wrong spells lock the door', async ({request}) => {
  const ip = newIp();
  expect((await rpc(request, 'wb_me', {spell: 'not a real spell'}, ip)).error).toMatch(/opens no door/);
  for (let i = 0; i < 19; i++) await rpc(request, 'wb_me', {spell: 'still wrong ' + i}, ip);
  expect((await rpc(request, 'wb_me', {spell: 'wrong again'}, ip)).error).toMatch(/Too many wrong spells/);
  // a different address is unaffected
  expect((await rpc(request, 'wb_me', {spell: 'wrong again'}, newIp())).error).toMatch(/opens no door/);
});

test('joins are capped at 60 an hour across the whole world', async ({request}) => {
  await sql(`insert into wb.limits (who, action, slot, n) values ('all', 'join', wb.limit_slot('1 hour'), 60)`);
  expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Late', look: LOOK})).error).toMatch(/Too many new wizards/);
});

test('skin tone and hair colour are kept when chosen, and only as whole numbers 0 to 4', async ({request}) => {
  const w = await makeWizard(request, 'Swatchy Sam', {...LOOK, skin: 3, hair: 0, junk: 'x'.repeat(500)});
  const [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look).toEqual({...LOOK, skin: 3, hair: 0});            // extra keys are dropped
  for (const bad of [{skin: 5}, {hair: -1}, {skin: '2'}, {hair: 1.5}, {skin: null, hair: 'red'}])
    expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Odd Look', look: {...LOOK, ...bad}})).error).toMatch(/cannot be made/);
  // the Wardrobe changes them too, in the first two days for free
  await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, skin: 1, hair: 4}});
  const [after] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(after.look).toEqual({...LOOK, skin: 1, hair: 4});
  // and an old look without them still works
  const old = await makeWizard(request, 'Plain Pat');
  const [p] = await sql('select look from wb.wizards where id = $1', [old.id]);
  expect(p.look).toEqual(LOOK);
});

test('a face is lit unless the wizard picks a shadowed one', async ({request}) => {
  const w = await makeWizard(request, 'Shady Shel', {...LOOK, face: 'shadow'});
  const [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look.face).toBe('shadow');
  expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Odd Face', look: {...LOOK, face: 'grinning'}})).error).toMatch(/cannot be made/);
  await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, face: 'lit'}});
  const [after] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(after.look.face).toBe('lit');
});
