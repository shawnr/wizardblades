// Gentle suggestions: a star on the floors and the study that would help most right now.
// New towers see Kitchen and Library; the stars move on as floors go up (or onto the list).
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });

const starred = page => page.locator('#build-pick button.suggest').evaluateAll(bs => bs.map(b => b.dataset.kind).sort());

test('a new tower stars Kitchen and Library, then the stars move on', async ({page, request}) => {
  const w = await makeWizard(request, 'Newbie Nim'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`update wb.towers set mana = 500, lore = 200, duty_day = wb.pacific_day(now()), duty_mult = 1 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect.poll(() => starred(page)).toEqual(['kitchen', 'library']);
  await expect(page.locator('#build-pick button[data-kind=kitchen] .why')).toHaveText('Suggested: Tea keeps your apprentices happy.');
  await expect(page.locator('#build-pick button[data-kind=kitchen] .star')).toHaveText('★');
  // with a Kitchen and a Library up, the stars move on (a Forge, plus more Tea if it's running low)
  for (const [i, k] of ['kitchen', 'library'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await page.reload(); await visible(page, 'tower');
  await expect.poll(() => starred(page)).toContain('forge');
  expect(await starred(page)).toHaveLength(2);
  expect(await starred(page)).not.toContain('kitchen');
  expect(await starred(page)).not.toContain('library');
  // a study is suggested too: Sharper Quills first
  await expect(page.locator('#rs-pick button.suggest')).toHaveCount(1);
  await expect(page.locator('#rs-pick button.suggest')).toHaveAttribute('data-up', 'quills');
  await expect(page.locator('#rs-pick button.suggest .why')).toContainText('More Lore');
});

test('the rules: queued floors count, low Tea asks for brewing, locked floors are never starred', async ({page, request}) => {
  const w = await makeWizard(request, 'Rule Rook'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // the tower's first answer carries the rules
  await expect.poll(() => page.evaluate(async () => !!(await import('/js/play/state.js')).S.tw)).toBe(true);
  const r = await page.evaluate(async () => {
    const {suggestFloors, suggestStudy} = await import('/js/play/suggest.js');
    const R = (await import('/js/play/state.js')).S.tw.rules;   // the real rules, from the server
    const kinds = list => list.map(x => x.kind);
    const base = {floors: [{kind: 'hearth'}], unlocks: {workshop: 3, bathhouse: 3, armory: 4, tearoom: 10}, rules: R, teacup: {target: 1}};
    const ups = [{key: 'quills', level: 0, max: 5}, {key: 'teapot', level: 0, max: 4}, {key: 'knack', level: 0, max: 4}, {key: 'scaffolds', level: 0, max: 5}, {key: 'cauldrons', level: 0, max: 5}];
    return {
      fresh: kinds(suggestFloors(base)),
      queued: kinds(suggestFloors({...base, building: {kind: 'kitchen'}, queue: ['library']})),
      thirsty: kinds(suggestFloors({...base, floors: [{kind: 'hearth'}, {kind: 'kitchen'}, {kind: 'library'}], rules: R, teacup: {target: .4}})),
      locked: kinds(suggestFloors({...base, floors: [{kind: 'hearth'}, {kind: 'kitchen'}, {kind: 'library'}, {kind: 'forge'}, {kind: 'observatory'}].slice(0, 2), unlocks: {...base.unlocks, library: 9}})),
      study: suggestStudy({upgrades: ups, rules: R, teacup: {target: 1}}),
      studyThirsty: suggestStudy({upgrades: ups.map(u => u.key === 'quills' ? {...u, level: 1} : u), rules: R, teacup: {target: .5}}).key,
      studyBuilders: suggestStudy({upgrades: ups.map(u => u.key === 'quills' ? {...u, level: 3} : u), builders: true, rules: R, teacup: {target: 1}}).key,
      none: suggestStudy({upgrades: ups.map(u => ({...u, level: u.max})), rules: R, teacup: {target: 1}}),
    };
  });
  expect(r.fresh).toEqual(['kitchen', 'library']);
  expect(r.queued).toEqual(['forge', 'observatory']);           // what's being built or queued counts as had
  expect(r.thirsty).toEqual(['garden', 'forge']);                 // low Tea: the best brewer unlocked (Tea Room is locked)
  expect(r.locked).not.toContain('library');                      // locked kinds are never suggested
  expect(r.study.key).toBe('quills');
  expect(r.studyThirsty).toBe('teapot');
  expect(r.studyBuilders).toBe('scaffolds');
  expect(r.none).toBe(null);
});
