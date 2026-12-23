// Tomes of History chapters: Claude writes each month once, from the annals (supabase/functions/tome-write).
// The database side: a month is claimed so two readers never pay for one chapter, saved once, and
// served from wb_tome. The Archivist's instructions and checks are plain JS, tested here too.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';
import { calDay, datedNotes, prompt, check, clashes, SYSTEM } from '../../supabase/functions/tome-write/chapter.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`delete from wb.annals`); });
const start = `wb.game_start((wb.cfg('clock')->>'base')::date)`;

async function annalled(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`update wb.towers set placed_at = ${start} where wizard_id = $1`, [w.id]);
  await sql(`select wb.write_annals(${start} + interval '9 days')`);
  return w;
}
const claim = (spell, tower, m = 1) => sql(`select public.wb_tome_claim($1, $2, 1, $3) c`, [spell, tower, m]).then(r => r[0].c);

test('a month is claimed, written once, and served to every reader after', async ({request}) => {
  const w = await annalled(request);
  const v = await makeWizard(request);
  const c = await claim(v.spell, w.id);
  expect(c.notes.tower.wizard).toBe(w.name);
  expect(c).toMatchObject({year: 1, month: 1, model: 'claude-opus-5-5', previous: null});
  expect(c.clock.base).toBeTruthy();
  // someone else asking meanwhile is told it is being written
  expect(await claim(w.spell, w.id)).toEqual({busy: true});
  const saved = (await sql(`select public.wb_tome_save($1, 1, 1, 'The Month of the Snails', 'It was the month of the snails.', 'claude-opus-5-5') s`, [w.id]))[0].s;
  expect(saved).toEqual({title: 'The Month of the Snails', prose: 'It was the month of the snails.'});
  // a second save never overwrites it
  await sql(`select public.wb_tome_save($1, 1, 1, 'Other', 'Other.', 'x')`, [w.id]);
  expect(await claim(v.spell, w.id)).toEqual({done: true, title: 'The Month of the Snails', prose: 'It was the month of the snails.'});
  const y1 = await call(request, 'wb_tome', {spell: v.spell, tower: w.id, year: 1});
  expect(y1.months[0].chapter).toEqual({title: 'The Month of the Snails', prose: 'It was the month of the snails.'});
  // the next month carries on from how this one ended
  expect((await claim(v.spell, w.id, 2)).previous).toBe('It was the month of the snails.');
});

test('a failed writing lets the next reader try; only the Edge Function may claim or save', async ({request}) => {
  const w = await annalled(request);
  await claim(w.spell, w.id);
  await sql(`select public.wb_tome_release($1, 1, 1)`, [w.id]);
  expect((await claim(w.spell, w.id)).notes).toBeTruthy();
  expect((await sql(`select public.wb_tome_claim('nope', $1, 1, 1) c`, [w.id]))[0].c.error).toBeTruthy();
  await expect(claim(w.spell, w.id, 12)).rejects.toThrow(/not been written up/);
  for (const [fn, args] of [['wb_tome_claim', {spell: w.spell, tower: w.id, year: 1, month: 1}],
                            ['wb_tome_save', {tower: w.id, year: 1, month: 1, title: 'x', prose: 'x', model: 'x'}],
                            ['wb_tome_release', {tower: w.id, year: 1, month: 1}]])
    expect((await rpc(request, fn, args)).ok, fn).toBe(false);
});

test('the Archivist gets calendar dates, the house rules and the month\'s records', () => {
  const clock = {base: '2026-12-20', year: 1};
  expect(calDay('2026-12-20', clock)).toBe('the 1st of January');
  expect(calDay('2027-02-22', clock)).toBe('the 6th of March');
  expect(calDay('2026-12-01', clock)).toBe('long ago');
  const notes = {tower: {wizard: 'Mirabel Quince'}, pages: [{who: 'Jory', day: '2026-12-24', text: 'Snow!'}], marks: []};
  expect(datedNotes(notes, clock).pages[0]).toEqual({who: 'Jory', day: 'the 5th of January', text: 'Snow!'});
  const p = prompt({notes, previous: null, clock, year: 1, month: 1, words: [900, 1600]});
  expect(p).toContain('January, Year 1, in the tower of Mirabel Quince');
  expect(p).toContain('the 5th of January');
  expect(p).toContain('first chapter');
  expect(prompt({notes, previous: 'And so it ended.', clock, year: 1, month: 2, gentle: true})).toMatch(/And so it ended\.[\s\S]*<\/previous>/);
  for (const rule of [/Nobody ever dies/, /word for word/, /they\/them/, /No em dashes/]) expect(SYSTEM).toMatch(rule);
  // a cozy fantasy drama (Shawn, Dec 21) that never ends on a stock line
  for (const rule of [/cozy fantasy, told as a gentle drama/, /small arc and a turn/, /Never end on a summing-up/, /never quote the same sentence twice/]) expect(SYSTEM).toMatch(rule);
});

test('a chapter that breaks a house rule is sent back', () => {
  const body = 'Jory and Cedric became sweethearts. '.repeat(40);
  expect(check(`# The Snails\n\n## One\n\n${body}`, {marks: []})).toMatchObject({ok: true, title: 'The Snails'});
  expect(check(body, {marks: []})).toMatchObject({ok: false, why: 'no title'});
  expect(check(`# T\n\n${body} Then there was blood.`, {marks: []})).toMatchObject({ok: false, why: 'grim word'});
  expect(check(`# T\n\n${body} The goldfish died of old age.`, {marks: []})).toMatchObject({ok: false, why: 'death'});
  // a found pet may die of old age, gently
  expect(check(`# T\n\n${body} The goldfish died of old age.`, {marks: [{kind: 'pet'}]}).ok).toBe(true);
  expect(check('# T\n\nToo short.', {marks: []})).toMatchObject({ok: false, why: 'too short'});
});

test('the Archivist is told to be clear: introduce people and colds, name every writer, keep look-alike names apart', () => {
  for (const rule of [/never played the game/, /"about" line/, /writer's name right beside every quotation/, /shares a name with a wizard/, /Connect two moments only when the records connect them/])
    expect(SYSTEM).toMatch(rule);
  const notes = {tower: {wizard: 'Mirabel Quince'}, folk: [{name: 'Odo'}, {name: 'Hollis'}], marks: [{kind: 'letter', who: 'Odo', other: 'Gertie', other_tower: 'Odo Fennick'}], pages: []};
  expect(clashes(notes)).toBe('Take care with names: Odo (an apprentice of this tower) and Odo Fennick (a wizard) are different people.');
  expect(clashes({...notes, marks: []})).toBe('');
  const p = prompt({notes, previous: null, clock: {base: '2026-12-20', year: 1}, year: 1, month: 1});
  expect(p).toContain('Odo Fennick (a wizard) are different people');
  expect(p).toContain('h_anniv an anniversary');
});
