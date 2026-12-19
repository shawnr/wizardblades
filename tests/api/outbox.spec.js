// The crow post office used by the send-mail Edge Function (service role only).
import { test, expect } from '@playwright/test';
import { sql } from '../helpers.js';

const asService = async q => { await sql('set role service_role'); try { return await sql(q); } finally { await sql('reset role'); } };

test.beforeEach(async () => { await sql('delete from wb.outbox'); await sql('delete from wb.mailbag'); });

test('take leases emails so two senders never grab the same one', async () => {
  await sql(`insert into wb.outbox (to_email, subject, body, kind) select 'o' || g || '@example.com', 's', 'b', 'test' from generate_series(1, 5) g`);
  const first = await asService('select id from public.wb_outbox_take(3)');
  const second = await asService('select id from public.wb_outbox_take(10)');
  expect(first).toHaveLength(3);
  expect(second).toHaveLength(2);
  expect(first.map(r => r.id).filter(id => second.some(s => s.id === id))).toEqual([]);
  expect(await asService('select id from public.wb_outbox_take(10)')).toHaveLength(0);
});

test('done marks sent; an error releases the email for a retry, up to 5 tries', async () => {
  const [{id: ok}] = await sql(`insert into wb.outbox (to_email, subject, body, kind) values ('ok@example.com', 's', 'b', 'test') returning id`);
  const [{id: bad}] = await sql(`insert into wb.outbox (to_email, subject, body, kind) values ('bad@example.com', 's', 'b', 'test') returning id`);
  await asService('select * from public.wb_outbox_take(10)');
  await asService(`select public.wb_outbox_done(${ok}, null), public.wb_outbox_done(${bad}, '500 server sulking')`);
  let [stats] = await asService('select public.wb_outbox_stats() s');
  expect(stats.s).toEqual({waiting: 1, failed: 0, sent_24h: 1});
  for (let i = 0; i < 4; i++){
    const got = await asService('select id from public.wb_outbox_take(10)');
    expect(got.map(r => r.id)).toEqual([bad]);
    await asService(`select public.wb_outbox_done(${bad}, 'still sulking')`);
  }
  expect(await asService('select id from public.wb_outbox_take(10)')).toHaveLength(0);
  [stats] = await asService('select public.wb_outbox_stats() s');
  expect(stats.s).toEqual({waiting: 0, failed: 1, sent_24h: 1});
  const [row] = await sql('select error from wb.outbox where id = $1', [bad]);
  expect(row.error).toBe('still sulking');
});

test('a stuck lease is picked up again after 10 minutes', async () => {
  await sql(`insert into wb.outbox (to_email, subject, body, kind) values ('stuck@example.com', 's', 'b', 'test')`);
  expect(await asService('select id from public.wb_outbox_take(1)')).toHaveLength(1);
  await sql(`update wb.outbox set claimed_at = now() - interval '11 minutes'`);
  expect(await asService('select id from public.wb_outbox_take(1)')).toHaveLength(1);
});

test('stays under the free plan: at most 95 sent in a day', async () => {
  await sql(`insert into wb.outbox (to_email, subject, body, kind, sent_at) select 'old@example.com', 's', 'b', 'test', now() - interval '1 hour' from generate_series(1, 93)`);
  await sql(`insert into wb.outbox (to_email, subject, body, kind) select 'new@example.com', 's', 'b', 'test' from generate_series(1, 5)`);
  expect(await asService('select id from public.wb_outbox_take(20)')).toHaveLength(2);
});
