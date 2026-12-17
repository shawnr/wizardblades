// send-mail: drains the wb.outbox queue through Resend.
// Called every 15 minutes by .github/workflows/crows.yml (which also keeps the
// free Supabase project awake). Anyone may call it: all it does is send mail
// that is already queued, so JWT verification is off (see supabase/config.jsonc).
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   resend_api_key  required to send; without it the queue just waits
//   mail_from       optional, default "Wizard Blades Crow Post <crows@wizardblades.com>"
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// the dashboard only allows lowercase secret names, so read either spelling
const env = (name: string) => Deno.env.get(name.toLowerCase()) ?? Deno.env.get(name);
const RESEND = env("RESEND_API_KEY");
const FROM = env("MAIL_FROM") ?? "Wizard Blades Crow Post <crows@wizardblades.com>";

type Mail = { id: number; to_email: string; subject: string; body: string; kind: string };

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: SERVICE,
      Authorization: `Bearer ${SERVICE}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name}: ${r.status} ${await r.text()}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function send(m: Mail): Promise<string | null> {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND}`,
      "Content-Type": "application/json",
      // Resend drops a repeat with the same key for 24h, so a retry never doubles up
      "Idempotency-Key": `wb-outbox-${m.id}`,
    },
    body: JSON.stringify({ from: FROM, to: [m.to_email], subject: m.subject, text: m.body }),
  });
  return r.ok ? null : `${r.status} ${(await r.text()).slice(0, 300)}`;
}

Deno.serve(async () => {
  const json = (o: unknown, status = 200) =>
    new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  try {
    if (!RESEND) return json({ ok: true, note: "no resend_api_key yet; mail waits", ...(await rpc<Record<string, number>>("wb_outbox_stats")) });
    const batch = await rpc<Mail[]>("wb_outbox_take", { n: 20 });
    let sent = 0, failed = 0;
    for (const m of batch) {
      const err = await send(m);
      await rpc("wb_outbox_done", { id: m.id, err });
      err ? failed++ : sent++;
    }
    return json({ ok: true, sent, failed, ...(await rpc<Record<string, number>>("wb_outbox_stats")) });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});
