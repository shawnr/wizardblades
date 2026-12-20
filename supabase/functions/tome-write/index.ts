// tome-write: the Archivist writes one chapter of a tower's Tomes of History with Claude.
// The page calls it once per month that has annals but no chapter yet (js/tomes/); each chapter
// is written once, kept in wb.tome_chapters, and served from wb_tome after that. A month being
// written by someone else comes back {busy: true}.
//
// POST {spell, tower, year, month} -> {title, prose} | {busy: true} | {error}
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   anthropic_api_key  required; without it the page is told the Archivist is away
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// The model, effort and length are in wb.config 'tomes'.
import Anthropic from "npm:@anthropic-ai/sdk@^1.23.0";
import { SYSTEM, prompt, check } from "./chapter.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const env = (name: string) => Deno.env.get(name.toLowerCase()) ?? Deno.env.get(name);
const KEY = env("ANTHROPIC_API_KEY");
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text;
    try { msg = JSON.parse(text).message ?? text; } catch { /* keep the text */ }
    throw Object.assign(new Error(msg), { status: r.status });
  }
  return (text ? JSON.parse(text) : null) as T;
}

type Claim = {
  error?: string; done?: boolean; busy?: boolean; title?: string; prose?: string;
  notes?: Record<string, unknown>; previous?: string | null; clock?: { base: string; year: number };
  year?: number; month?: number; gentle?: boolean; model?: string; effort?: string; max_tokens?: number; words?: [number, number];
};

async function write(c: Claim): Promise<{ text: string; model: string }> {
  const client = new Anthropic({ apiKey: KEY });
  const stream = client.beta.messages.stream({
    model: c.model ?? "claude-opus-5-5",
    max_tokens: c.max_tokens ?? 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: (c.effort ?? "medium") as "low" | "medium" | "high" },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt(c as Parameters<typeof prompt>[0]) }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("the Archivist declined to write this one");
  if (msg.stop_reason === "max_tokens") throw new Error("the chapter ran long");
  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  return { text, model: msg.model };
}

Deno.serve(async (req) => {
  const json = (o: unknown, status = 200) =>
    new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!KEY) return json({ error: "The Archivist is away. Come back another day." }, 503);
  let body: { spell?: string; tower?: string; year?: number; month?: number };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const { spell, tower, year, month } = body;
  if (!spell || !tower || !year || !month) return json({ error: "Bad request" }, 400);
  let claim: Claim;
  try {
    claim = await rpc<Claim>("wb_tome_claim", { spell, tower, year, month });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
  if (claim.error) return json({ error: claim.error }, 403);
  if (claim.done) return json({ title: claim.title, prose: claim.prose });
  if (claim.busy) return json({ busy: true });
  try {
    // one more go if the first draft breaks a house rule
    for (let tries = 0; tries < 2; tries++) {
      const { text, model } = await write(claim);
      const ok = check(text, claim.notes ?? {});
      if (ok.ok) return json(await rpc("wb_tome_save", { tower, year, month, title: ok.title, prose: ok.prose, model }));
      console.warn(`tome-write ${tower} ${year}/${month}: draft refused (${ok.why})`);
    }
    throw new Error("the chapter would not come right");
  } catch (e) {
    await rpc("wb_tome_release", { tower, year, month }).catch(() => {});
    console.error("tome-write", String(e));
    return json({ error: "The Archivist's quill broke. Try again in a little while." }, 502);
  }
});
