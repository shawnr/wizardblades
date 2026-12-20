// Titles: every wizard gets one ("the Grey"), rolled from a long list, never reused.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, CARD, LOOK, newIp, newEmail } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await sql('update wb.titles set hold = null, held_until = null where used_at is null'); });

test('there is a long list of titles', async () => {
  const [{n}] = await sql('select count(*)::int n from wb.titles');
  expect(n).toBeGreaterThanOrEqual(500);
});

test('rolling holds a title; rolling again lets it go and gives another', async ({request}) => {
  const a = await call(request, 'wb_roll_title', {card: CARD});
  expect(a.title).toMatch(/^(the|of) /);
  const [held] = await sql('select held_until > now() as held from wb.titles where title = $1', [a.title]);
  expect(held.held).toBe(true);
  const b = await call(request, 'wb_roll_title', {card: CARD, hold: a.hold});
  expect(b.title).not.toBe(a.title);
  const [freed] = await sql('select hold from wb.titles where title = $1', [a.title]);
  expect(freed.hold).toBeNull();
});

test('joining takes the held title, and it is never given out again', async ({request}) => {
  const r = await call(request, 'wb_roll_title', {card: CARD});
  const w = await call(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Titled Tam', look: LOOK, hold: r.hold});
  expect(w.title).toBe(r.title);
  expect((await call(request, 'wb_me', {spell: w.spell})).title).toBe(r.title);
  const [row] = await sql('select used_by, used_at is not null as used from wb.titles where title = $1', [r.title]);
  expect(row).toEqual({used_by: w.id, used: true});
  // even after the wizard leaves, the title stays retired
  await call(request, 'wb_forget', {spell: w.spell, name: 'Titled Tam'});
  const [after] = await sql('select used_at is not null as used from wb.titles where title = $1', [r.title]);
  expect(after.used).toBe(true);
});

test('joining without a roll still gets a title', async ({request}) => {
  const w = await makeWizard(request, 'Unrolled Una');
  expect(w.title).toMatch(/^(the|of) /);
  const chron = await sql(`select text from wb.chronicle where kind = 'join' order by id desc limit 1`);
  expect(chron[0].text).toContain(`Unrolled Una ${w.title}`);
});

test('a held title is not rolled by anyone else, and used titles never come up', async ({request}) => {
  // keep three titles that no earlier test has used or is holding, and mark the rest used
  const free = (await sql(`select title from wb.titles where used_at is null and (held_until is null or held_until < now()) order by random() limit 3`)).map(r => r.title);
  expect(free).toHaveLength(3);
  await sql(`update wb.titles set used_at = now() where used_at is null and not (title = any($1))`, [free]);
  try {
    const a = await call(request, 'wb_roll_title', {card: CARD}, newIp());
    const b = await call(request, 'wb_roll_title', {card: CARD}, newIp());
    const c = await call(request, 'wb_roll_title', {card: CARD}, newIp());
    expect(new Set([a.title, b.title, c.title])).toEqual(new Set(free));
    expect((await rpc(request, 'wb_roll_title', {card: CARD}, newIp())).error).toMatch(/run out of titles/);
  } finally {
    await sql('update wb.titles set used_at = null, hold = null, held_until = null where used_by is null');
  }
});

test('towers on the map carry their wizard\'s title', async ({request}) => {
  await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Mapped Mo');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.towers[0]).toMatchObject({name: 'Mapped Mo', title: w.title});
});
