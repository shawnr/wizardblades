// What the public API key can and cannot reach.
import { test, expect } from '@playwright/test';
import { rpc, makeWizard, sql, resetLimits } from '../helpers.js';

test.beforeEach(() => resetLimits());

test('tables are not reachable through the API', async ({request}) => {
  for (const t of ['wizards', 'wb.wizards', 'posts', 'emails', 'outbox', 'config']){
    const r = await request.get(`/rest/v1/${t}`);
    expect(r.ok(), t).toBe(false);
  }
});

test('internal and mail-sender functions cannot be called by visitors', async ({request}) => {
  for (const [fn, args] of [['wb_outbox_take', {n: 5}], ['wb_outbox_done', {id: 1}], ['wb_outbox_stats', {}], ['block_word', {w: 'x'}], ['sha', {t: 'x'}]]){
    const r = await rpc(request, fn, args);
    expect(r.ok, fn).toBe(false);
  }
});

test('the anon role can only execute the public game functions', async () => {
  const rows = await sql(`
    select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'wb') and has_function_privilege('anon', p.oid, 'execute') order by 1`);
  expect([...new Set(rows.map(r => r.proname))]).toEqual(['wb_act', 'wb_apprentice', 'wb_bench', 'wb_cast', 'wb_chat', 'wb_codex', 'wb_defend', 'wb_email_set', 'wb_email_token', 'wb_flag', 'wb_forget', 'wb_founder', 'wb_gate', 'wb_help', 'wb_join', 'wb_lost_spell', 'wb_me', 'wb_place', 'wb_plan', 'wb_plea', 'wb_post', 'wb_pour', 'wb_prefs', 'wb_rekey', 'wb_restyle', 'wb_roll_title', 'wb_shop', 'wb_strike', 'wb_tea', 'wb_tidy', 'wb_tome', 'wb_tower', 'wb_works', 'wb_world']);
  const tables = await sql(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'wb' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'select')`);
  expect(tables).toEqual([]);
  const rls = await sql(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'wb' and c.relkind = 'r' and not c.relrowsecurity`);
  expect(rls).toEqual([]);
});

test('every public function runs with an empty search path', async () => {
  const rows = await sql(`select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'wb\\_%' and p.prosecdef`);
  expect(rows.length).toBeGreaterThan(10);
  for (const r of rows) expect(r.proconfig, r.proname).toContain('search_path=""');
});

test('faking X-Forwarded-For does not dodge the wrong-spell lock', async ({request}) => {
  const real = '203.0.113.9';
  for (let i = 0; i < 20; i++){
    await request.post('/rest/v1/rpc/wb_me', {data: {spell: 'guess ' + i}, headers: {'cf-connecting-ip': real, 'x-forwarded-for': `198.51.100.${i}, ${real}`}});
  }
  const r = await request.post('/rest/v1/rpc/wb_me', {data: {spell: 'one more'}, headers: {'cf-connecting-ip': real, 'x-forwarded-for': '198.51.100.250'}});
  expect((await r.json()).error).toMatch(/Too many wrong spells/);
  // without Cloudflare's header, the last X-Forwarded-For entry (added by the gateway) counts
  for (let i = 0; i < 20; i++){
    await request.post('/rest/v1/rpc/wb_me', {data: {spell: 'guess ' + i}, headers: {'x-forwarded-for': `198.51.100.${i}, 192.0.2.7`}});
  }
  const r2 = await request.post('/rest/v1/rpc/wb_me', {data: {spell: 'one more'}, headers: {'x-forwarded-for': '1.2.3.4, 192.0.2.7'}});
  expect((await r2.json()).error).toMatch(/Too many wrong spells/);
});

test('the right spell still works for a locked-out neighbour address', async ({request}) => {
  const w = await makeWizard(request);
  const r = await rpc(request, 'wb_me', {spell: w.spell}, '203.0.113.200');
  expect(r.ok).toBe(true);
});

test('a spell is needed for everything that acts as a wizard', async ({request}) => {
  await makeWizard(request);
  for (const [fn, args] of [['wb_me', {}], ['wb_world', {}], ['wb_place', {x: 800, y: 470}], ['wb_post', {courier: 'raven', heading: 'x', body: '', signature: ''}],
    ['wb_flag', {post_id: 1}], ['wb_prefs', {no_pranks: true}], ['wb_forget', {name: 'x'}], ['wb_email_set', {email: 'a@b.cd', level: 'none'}]]){
    const r = await rpc(request, fn, {spell: 'open sesame please now', ...args});
    expect(r.error, fn).toMatch(/opens no door/);
  }
});
