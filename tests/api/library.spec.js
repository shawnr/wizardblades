// The library's shelf is in order, and the Map knows about the building.
import { test, expect } from '@playwright/test';
import { BOOKS, FORMATS, fileOf } from '../../js/play/shelf.js';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test('every book has a room in the library, and three wait in the crate', async () => {
  const rooms = (await sql(`select key from wb.work_stages where work = 'library'`)).map(r => r.key);
  expect(new Set(BOOKS.map(b => b.id)).size).toBe(BOOKS.length);
  for (const b of BOOKS){ expect(rooms).toContain(b.wing); expect(b.blurb.length).toBeGreaterThan(20); }
  expect(BOOKS.filter(b => b.crate)).toHaveLength(3);
  expect(FORMATS.map(f => f.key)).toEqual(['epub', 'kindle', 'kobo', 'advanced']);
  // a path with a third part (a translator or illustrator) runs into the file's name too
  expect(fileOf(BOOKS.find(b => b.id === 'vathek'), FORMATS[1])).toBe('https://standardebooks.org/ebooks/william-beckford/vathek/samuel-henley/downloads/william-beckford_vathek_samuel-henley.azw3');
});
test('the Map hears about a work once it has started, and never while the works are shut', async ({request}) => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.work_builds');
  const w = await makeWizard(request, 'Map Mo'); await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const seen = async () => (await call(request, 'wb_world', {spell: w.spell})).public;
  expect(await seen()).toEqual([]);
  await sql(`update wb.config set value = 'true' where key = 'works_on'`);
  await call(request, 'wb_works', {spell: w.spell});
  await sql('update wb.work_builds set need = 30, got = 17');
  const [lib] = await seen();
  expect(lib).toMatchObject({work: 'library', built: [], next: {key: 'library_reading', part: .5}});
  expect(lib.stages).toHaveLength(8);
  await sql(`update wb.config set value = 'false' where key = 'works_on'`);
  expect(await seen()).toEqual([]);
  await sql('delete from wb.work_builds'); await sql(`delete from wb.chronicle where kind = 'works'`);
});

test('every two rooms open lends every reading list one more place, while the works are open', async ({request}) => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.work_builds');
  const [{n: before}] = await sql('select wb.study_slots(0) n'), slots = async () => (await sql('select wb.study_slots(0) n'))[0].n;
  const open = k => sql(`insert into wb.work_builds (stage, need, got, opened_at) values ($1, 1, 1, now())`, [k]);
  await sql(`update wb.config set value = 'true' where key = 'works_on'`);
  await open('library_reading'); expect(await slots()).toBe(before);
  await open('library_folk'); expect(await slots()).toBe(before + 1);
  await open('library_cellar'); await open('library_locked'); expect(await slots()).toBe(before + 2);
  const c = await call(request, 'wb_codex'); expect(c.works).toMatchObject({daily: 2, rooms_per_place: 2, mana: 5000});
  await sql(`update wb.config set value = 'false' where key = 'works_on'`);
  expect(await slots()).toBe(before);
  await sql('delete from wb.work_builds');
});
