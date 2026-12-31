-- Every table, as the migrations leave it. Written by tools/schema.mjs (npm run schema); do not edit.

create table wb.alert_advice (
  id integer default nextval('wb.alert_advice_id_seq'::regclass) not null,
  text text not null,
  PRIMARY KEY (id)
);

create table wb.annals (
  wizard_id uuid not null,
  year integer not null,
  month integer not null,
  first_day date not null,
  last_day date not null,
  notes jsonb not null,
  made_at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id, year, month),
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE,
  CHECK (((month >= 1) AND (month <= 12)))
);

create table wb.app_visit_days (
  wizard_id uuid not null,
  day date not null,
  PRIMARY KEY (wizard_id, day),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.app_visits (
  apprentice_id bigint not null,
  day date not null,
  host uuid not null,
  reason text not null,
  m0 integer not null,
  m1 integer not null,
  idx integer not null,
  met bigint,
  fad text,
  PRIMARY KEY (apprentice_id, day),
  FOREIGN KEY (apprentice_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  FOREIGN KEY (host) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  FOREIGN KEY (met) REFERENCES wb.apprentices(id) ON DELETE SET NULL,
  CHECK ((reason = ANY (ARRAY['help'::text, 'tidy'::text, 'errand'::text, 'tournament'::text, 'dance'::text])))
);
CREATE INDEX app_visits_host_idx ON wb.app_visits USING btree (host, day);

create table wb.apprentice_names (
  name text not null,
  PRIMARY KEY (name)
);

create table wb.apprentices (
  id bigint generated always as identity not null,
  wizard_id uuid not null,
  name text not null,
  quirk text not null,
  joined_at timestamp with time zone default now() not null,
  likes text[],
  fear text,
  goal text,
  strength text,
  weakness text,
  home text,
  before text,
  why text,
  life jsonb default '{}'::jsonb not null,
  story jsonb default '[]'::jsonb not null,
  away_since timestamp with time zone,
  away_to uuid,
  condition text,
  condition_on date,
  PRIMARY KEY (id),
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE,
  CHECK ((condition = ANY (ARRAY['cane'::text, 'hand'::text, 'eye'::text, 'cough'::text, 'tired'::text])))
);
CREATE INDEX apprentices_wizard_id_idx ON wb.apprentices USING btree (wizard_id);
CREATE TRIGGER apprentice_life BEFORE INSERT ON wb.apprentices FOR EACH ROW EXECUTE FUNCTION wb.apprentice_life();

create table wb.bigbad_kinds (
  key text not null,
  name text not null,
  floors text[] not null,
  stat text not null,
  hint text not null,
  heralds text[] default '{}'::text[] not null,
  herald_says text[] default '{}'::text[] not null,
  arrival text default ''::text not null,
  PRIMARY KEY (key)
);

create table wb.bigbad_pledges (
  bigbad_id bigint not null,
  wizard_id uuid not null,
  mana double precision default 0 not null,
  ward double precision default 0 not null,
  PRIMARY KEY (bigbad_id, wizard_id),
  FOREIGN KEY (bigbad_id) REFERENCES wb.bigbads(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.bigbad_raids (
  bigbad_id bigint not null,
  wizard_id uuid not null,
  power double precision not null,
  active boolean not null,
  mana double precision default 0 not null,
  odd double precision default 0 not null,
  mess_floors integer[],
  mess_hours double precision,
  lore double precision default 0 not null,
  mess_levels integer,
  bonus integer default 0 not null,
  PRIMARY KEY (bigbad_id, wizard_id),
  FOREIGN KEY (bigbad_id) REFERENCES wb.bigbads(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.bigbad_variants (
  key text not null,
  kind text not null,
  name text not null,
  rout text not null,
  standoff text not null,
  mess text not null,
  mark text not null,
  giant text not null,
  traits jsonb default '{}'::jsonb not null,
  band text,
  seasons text[],
  PRIMARY KEY (key),
  FOREIGN KEY (band) REFERENCES wb.foes(key),
  FOREIGN KEY (kind) REFERENCES wb.bigbad_kinds(key)
);

create table wb.bigbads (
  id bigint generated always as identity not null,
  variant text not null,
  forecast_at timestamp with time zone default now() not null,
  arrives_at timestamp with time zone not null,
  ward double precision default 0 not null,
  size double precision,
  power double precision,
  outcome text,
  hero uuid,
  resolved_at timestamp with time zone,
  luck double precision default ((1)::double precision + ((wb.roll_luck() - (1)::double precision) / (2)::double precision)),
  rounds jsonb,
  moods text[] default wb.roll_moods() not null,
  base_size double precision,
  base_power double precision,
  waves jsonb default '[]'::jsonb not null,
  done integer default 0 not null,
  carry double precision default 0 not null,
  rewrite boolean default false not null,
  drill boolean default false not null,
  drill_by uuid,
  alerted text[] default '{}'::text[] not null,
  traits jsonb default '{}'::jsonb not null,
  opened integer default 0 not null,
  bars double precision[] default '{}'::double precision[] not null,
  hands integer[] default '{}'::integer[] not null,
  PRIMARY KEY (id),
  FOREIGN KEY (drill_by) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  FOREIGN KEY (hero) REFERENCES wb.wizards(id) ON DELETE SET NULL,
  FOREIGN KEY (variant) REFERENCES wb.bigbad_variants(key),
  CHECK ((outcome = ANY (ARRAY['rout'::text, 'standoff'::text, 'shenanigans'::text])))
);
CREATE TRIGGER bigbad_traits BEFORE INSERT OR UPDATE OF variant ON wb.bigbads FOR EACH ROW EXECUTE FUNCTION wb.bigbad_traits();
CREATE TRIGGER bigbad_ward AFTER UPDATE OF ward ON wb.bigbads FOR EACH ROW WHEN ((old.ward IS DISTINCT FROM new.ward)) EXECUTE FUNCTION wb.odds_stale('bigbad');
CREATE TRIGGER drill_settled AFTER UPDATE OF outcome ON wb.bigbads FOR EACH ROW WHEN (((old.outcome IS NULL) AND (new.outcome IS NOT NULL) AND new.drill)) EXECUTE FUNCTION wb.drill_settled();

create table wb.blocked (
  hash text not null,
  PRIMARY KEY (hash)
);

create table wb.bonds (
  a bigint not null,
  b bigint not null,
  kind text not null,
  since date not null,
  by_id bigint,
  promised date,
  PRIMARY KEY (a, b),
  FOREIGN KEY (a) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  FOREIGN KEY (b) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  FOREIGN KEY (by_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  CHECK ((a < b)),
  CHECK ((kind = ANY (ARRAY['friend'::text, 'best'::text, 'mentor'::text, 'crush'::text, 'courting'::text, 'sweetheart'::text, 'steady'::text, 'rival'::text])))
);
CREATE INDEX bonds_b_idx ON wb.bonds USING btree (b);

create table wb.carts (
  wizard_id uuid not null,
  parked integer not null,
  extras integer default 0 not null,
  day date not null,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.chronicle (
  id bigint generated always as identity not null,
  at timestamp with time zone default now() not null,
  text text not null,
  kind text default 'event'::text not null,
  wizard_id uuid default (NULLIF(current_setting('wb.wizard'::text, true), ''::text))::uuid,
  when_at timestamp with time zone,
  PRIMARY KEY (id)
);
CREATE INDEX chronicle_at_idx ON wb.chronicle USING btree (at DESC);
CREATE INDEX chronicle_wizard_id_at_idx ON wb.chronicle USING btree (wizard_id, at DESC) WHERE (wizard_id IS NOT NULL);

create table wb.config (
  key text not null,
  value jsonb not null,
  PRIMARY KEY (key)
);

create table wb.dances (
  host uuid not null,
  day date not null,
  towers integer default 1 not null,
  guests integer default 0 not null,
  PRIMARY KEY (host, day),
  FOREIGN KEY (host) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.decor (
  wizard_id uuid not null,
  key text not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id, key),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.defense_kinds (
  key text not null,
  ord integer not null,
  name text not null,
  round text not null,
  does text not null,
  kinds text[] default '{}'::text[] not null,
  min_level integer default 1 not null,
  distinct_kinds integer default 0 not null,
  effect text not null,
  amount double precision not null,
  PRIMARY KEY (key),
  CHECK ((round = ANY (ARRAY['might'::text, 'wisdom'::text, 'mischief'::text, 'mending'::text])))
);

create table wb.defenses (
  wizard_id uuid not null,
  key text not null,
  built_at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id, key),
  FOREIGN KEY (key) REFERENCES wb.defense_kinds(key),
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE
);

create table wb.diary (
  apprentice_id bigint not null,
  day date not null,
  text text not null,
  keys text[] default '{}'::text[] not null,
  tone text,
  memo text,
  PRIMARY KEY (apprentice_id, day),
  FOREIGN KEY (apprentice_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE
);
CREATE INDEX diary_day_idx ON wb.diary USING btree (day);

create table wb.emails (
  wizard_id uuid not null,
  email text not null,
  level text default 'bigbad'::text not null,
  confirmed boolean default false not null,
  token text default encode(extensions.gen_random_bytes(18), 'hex'::text) not null,
  created_at timestamp with time zone default now() not null,
  alerts text[] default '{forecast,hour,result}'::text[] not null,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  CHECK ((alerts <@ ARRAY['forecast'::text, 'hour'::text, 'result'::text])),
  CHECK ((level = ANY (ARRAY['none'::text, 'bigbad'::text, 'letters'::text])))
);
CREATE INDEX emails_key_idx ON wb.emails USING btree (wb.email_key(email));

create table wb.fake_forecasts (
  id integer default nextval('wb.fake_forecasts_id_seq'::regclass) not null,
  text text not null,
  PRIMARY KEY (id)
);

create table wb.flags (
  post_id bigint not null,
  wizard_id uuid not null,
  PRIMARY KEY (post_id, wizard_id),
  FOREIGN KEY (post_id) REFERENCES wb.posts(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.floor_stats (
  kind text not null,
  stat text not null,
  amount double precision not null,
  PRIMARY KEY (kind, stat)
);

create table wb.floors (
  wizard_id uuid not null,
  idx integer not null,
  kind text not null,
  built_at timestamp with time zone default now() not null,
  mess text,
  mess_until timestamp with time zone,
  PRIMARY KEY (wizard_id, idx),
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE
);

create table wb.foes (
  key text not null,
  name text not null,
  rout text not null,
  standoff text not null,
  mess text not null,
  mark text not null,
  solo boolean default false not null,
  plural boolean default false not null,
  size_k double precision default 1 not null,
  nerve double precision default 1 not null,
  hint text,
  PRIMARY KEY (key),
  CHECK (((nerve >= (0.2)::double precision) AND (nerve <= (2)::double precision))),
  CHECK (((size_k >= (0.5)::double precision) AND (size_k <= (2)::double precision)))
);

create table wb.invasions (
  id bigint generated always as identity not null,
  foe text not null,
  warned_at timestamp with time zone not null,
  arrives_at timestamp with time zone not null,
  ward double precision default 0 not null,
  size double precision,
  power double precision,
  outcome text,
  hero uuid,
  resolved_at timestamp with time zone,
  targets uuid[],
  x integer,
  y integer,
  scared double precision,
  luck double precision default wb.roll_attack_luck(),
  rounds jsonb,
  drill boolean default false not null,
  PRIMARY KEY (id),
  FOREIGN KEY (foe) REFERENCES wb.foes(key),
  FOREIGN KEY (hero) REFERENCES wb.wizards(id) ON DELETE SET NULL,
  CHECK ((outcome = ANY (ARRAY['rout'::text, 'standoff'::text, 'shenanigans'::text])))
);
CREATE INDEX invasions_arrives_at_idx ON wb.invasions USING btree (arrives_at) WHERE (outcome IS NULL);
CREATE INDEX invasions_targets_gin ON wb.invasions USING gin (targets);
CREATE TRIGGER drill_settled AFTER UPDATE OF outcome ON wb.invasions FOR EACH ROW WHEN (((old.outcome IS NULL) AND (new.outcome IS NOT NULL) AND new.drill)) EXECUTE FUNCTION wb.drill_settled();
CREATE TRIGGER invasion_ward AFTER UPDATE OF ward ON wb.invasions FOR EACH ROW WHEN ((old.ward IS DISTINCT FROM new.ward)) EXECUTE FUNCTION wb.odds_stale('attack');

create table wb.life_bits (
  kind text not null,
  text text not null,
  PRIMARY KEY (kind, text)
);

create table wb.life_events (
  key text not null,
  grp text not null,
  tone text,
  floor text,
  needs text,
  fear text,
  memo text,
  say jsonb not null,
  next text[],
  gap integer[],
  milestone text,
  step boolean default false not null,
  cool integer default 60 not null,
  extra jsonb,
  seasons text[],
  PRIMARY KEY (key),
  CHECK ((grp = ANY (ARRAY['day'::text, 'happening'::text, 'ailment'::text, 'fad'::text, 'feud'::text, 'rivalry'::text, 'meet'::text, 'heart'::text, 'visit'::text, 'letter'::text, 'hard'::text, 'pet'::text])))
);

create table wb.life_lines (
  kind text not null,
  n integer not null,
  text text not null,
  seasons text[],
  PRIMARY KEY (kind, n)
);

create table wb.life_marks (
  apprentice_id bigint not null,
  day date not null,
  kind text not null,
  key text not null,
  step integer not null,
  len integer not null,
  other bigint,
  role text,
  place text,
  PRIMARY KEY (apprentice_id, day, kind),
  FOREIGN KEY (apprentice_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  CHECK ((kind = ANY (ARRAY['sick'::text, 'fad'::text, 'feud'::text, 'rival'::text, 'meet'::text, 'heart'::text, 'visit'::text, 'letter'::text, 'hard'::text, 'pet'::text])))
);
CREATE INDEX life_marks_day_kind_idx ON wb.life_marks USING btree (day, kind);

create table wb.limits (
  who text not null,
  action text not null,
  slot timestamp with time zone not null,
  n integer default 0 not null,
  PRIMARY KEY (action, who, slot)
);
CREATE INDEX limits_slot_idx ON wb.limits USING btree (slot);

create table wb.mailbag (
  id bigint generated always as identity not null,
  wizard_id uuid not null,
  kind text not null,
  urgent boolean default false not null,
  subject text not null,
  body text not null,
  created_at timestamp with time zone default now() not null,
  post_id bigint,
  ready_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  FOREIGN KEY (post_id) REFERENCES wb.posts(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  CHECK ((kind = ANY (ARRAY['alert'::text, 'letter'::text, 'tag'::text, 'help'::text])))
);
CREATE INDEX mailbag_wizard ON wb.mailbag USING btree (wizard_id);

create table wb.mess_lines (
  id integer default nextval('wb.mess_lines_id_seq'::regclass) not null,
  kind text,
  level integer not null,
  text text not null,
  PRIMARY KEY (id),
  CHECK (((level >= 1) AND (level <= 3)))
);

create table wb.moods (
  key text not null,
  stat text not null,
  says text not null,
  PRIMARY KEY (key)
);

create table wb.odds_cache (
  kind text not null,
  id bigint not null,
  odds jsonb not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (kind, id),
  CHECK ((kind = ANY (ARRAY['attack'::text, 'bigbad'::text])))
);

create table wb.outbox (
  id bigint generated always as identity not null,
  to_email text not null,
  subject text not null,
  body text not null,
  kind text not null,
  created_at timestamp with time zone default now() not null,
  sent_at timestamp with time zone,
  error text,
  attempts integer default 0 not null,
  claimed_at timestamp with time zone,
  PRIMARY KEY (id)
);

create table wb.pairs (
  a bigint not null,
  b bigint not null,
  seen integer default 1 not null,
  met_on date not null,
  met_at text not null,
  last date not null,
  faded date,
  letters integer default 0 not null,
  PRIMARY KEY (a, b),
  FOREIGN KEY (a) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  FOREIGN KEY (b) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  CHECK ((a < b))
);
CREATE INDEX pairs_b_idx ON wb.pairs USING btree (b);

create table wb.pastimes (
  kind text not null,
  n integer not null,
  doing text not null,
  did text not null,
  PRIMARY KEY (kind, n)
);

create table wb.pets (
  id bigint generated always as identity not null,
  apprentice_id bigint not null,
  kind text not null,
  name text not null,
  from_id uuid,
  at timestamp with time zone default now() not null,
  found boolean default false not null,
  old_on date,
  gone date,
  gone_how text,
  PRIMARY KEY (id),
  FOREIGN KEY (apprentice_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE,
  FOREIGN KEY (from_id) REFERENCES wb.wizards(id) ON DELETE SET NULL,
  CHECK ((gone_how = ANY (ARRAY['old'::text, 'ran'::text])))
);
CREATE INDEX pets_apprentice_idx ON wb.pets USING btree (apprentice_id);

create table wb.plans (
  wizard_id uuid not null,
  spells text[] default '{}'::text[] not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.pledges (
  invasion_id bigint not null,
  wizard_id uuid not null,
  mana double precision default 0 not null,
  blades double precision default 0 not null,
  PRIMARY KEY (invasion_id, wizard_id),
  FOREIGN KEY (invasion_id) REFERENCES wb.invasions(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.post_tags (
  post_id bigint not null,
  wizard_id uuid not null,
  PRIMARY KEY (post_id, wizard_id),
  FOREIGN KEY (post_id) REFERENCES wb.posts(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX post_tags_wizard ON wb.post_tags USING btree (wizard_id);

create table wb.posts (
  id bigint generated always as identity not null,
  wizard_id uuid,
  courier text not null,
  heading text default ''::text not null,
  body text default ''::text not null,
  signature text default ''::text not null,
  to_wizard uuid,
  created_at timestamp with time zone default now() not null,
  deliver_at timestamp with time zone default now() not null,
  pinned_until timestamp with time zone,
  flags integer default 0 not null,
  hidden boolean default false not null,
  PRIMARY KEY (id),
  FOREIGN KEY (to_wizard) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE SET NULL
);
CREATE INDEX posts_deliver_at_idx ON wb.posts USING btree (deliver_at DESC);

create table wb.pours (
  invasion_id bigint not null,
  wizard_id uuid not null,
  pots integer not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (invasion_id, wizard_id),
  FOREIGN KEY (invasion_id) REFERENCES wb.invasions(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE
);

create table wb.quirks (
  quirk text not null,
  PRIMARY KEY (quirk)
);

create table wb.raids (
  invasion_id bigint not null,
  wizard_id uuid not null,
  defense double precision not null,
  active boolean not null,
  mana double precision default 0 not null,
  blades double precision default 0 not null,
  odd double precision default 0 not null,
  lore double precision default 0 not null,
  mess_floor integer,
  mess_floors integer[],
  mess_hours double precision,
  threat_move double precision default 1 not null,
  PRIMARY KEY (invasion_id, wizard_id),
  FOREIGN KEY (invasion_id) REFERENCES wb.invasions(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX raids_wizard_id_idx ON wb.raids USING btree (wizard_id);

create table wb.rekeys (
  token text default encode(extensions.gen_random_bytes(18), 'hex'::text) not null,
  wizard_id uuid not null,
  expires_at timestamp with time zone default (now() + '1 day'::interval) not null,
  used boolean default false not null,
  PRIMARY KEY (token),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.sent_items (
  id bigint generated always as identity not null,
  item text not null,
  from_id uuid not null,
  to_id uuid not null,
  at timestamp with time zone default now() not null,
  until timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  FOREIGN KEY (from_id) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  FOREIGN KEY (item) REFERENCES wb.shop_items(key),
  FOREIGN KEY (to_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX sent_items_from_idx ON wb.sent_items USING btree (from_id, at);
CREATE INDEX sent_items_to_idx ON wb.sent_items USING btree (to_id, until);

create table wb.shop_items (
  key text not null,
  kind text not null,
  name text not null,
  price integer not null,
  does text not null,
  log text,
  effect jsonb default '{}'::jsonb not null,
  ord integer not null,
  PRIMARY KEY (key),
  CHECK ((kind = ANY (ARRAY['prank'::text, 'decoration'::text, 'gift'::text]))),
  CHECK ((price > 0))
);

create table wb.siege_casts (
  bigbad_id bigint not null,
  wave integer not null,
  wizard_id uuid not null,
  slot integer not null,
  spell text not null,
  as_spell text,
  live boolean default false not null,
  power double precision default 0 not null,
  scare double precision default 0 not null,
  cast_at timestamp with time zone default now() not null,
  PRIMARY KEY (bigbad_id, wave, wizard_id, slot),
  FOREIGN KEY (bigbad_id) REFERENCES wb.bigbads(id) ON DELETE CASCADE,
  FOREIGN KEY (spell) REFERENCES wb.spell_kinds(key),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  CHECK ((slot >= 1))
);

create table wb.siege_chat (
  id bigint generated always as identity not null,
  bigbad_id bigint not null,
  wizard_id uuid,
  name text not null,
  text text not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  FOREIGN KEY (bigbad_id) REFERENCES wb.bigbads(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE SET NULL
);
CREATE INDEX siege_chat_bigbad_id_id_idx ON wb.siege_chat USING btree (bigbad_id, id);

create table wb.siege_seen (
  bigbad_id bigint not null,
  wizard_id uuid not null,
  wave integer not null,
  PRIMARY KEY (bigbad_id, wizard_id, wave),
  FOREIGN KEY (bigbad_id) REFERENCES wb.bigbads(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.spell_kinds (
  key text not null,
  ord integer not null,
  name text not null,
  stat text not null,
  does text not null,
  kinds text[] default '{}'::text[] not null,
  min_level integer default 1 not null,
  distinct_kinds integer default 0 not null,
  effect text not null,
  amount double precision not null,
  recharge integer default 30 not null,
  gear text,
  PRIMARY KEY (key),
  CHECK ((stat = ANY (ARRAY['might'::text, 'wisdom'::text, 'mischief'::text, 'mending'::text, 'luck'::text, 'any'::text])))
);

create table wb.spell_words (
  word text not null,
  PRIMARY KEY (word)
);

create table wb.stat_cache (
  wizard_id uuid not null,
  st jsonb not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.strikes (
  invasion_id bigint not null,
  wizard_id uuid not null,
  n integer not null,
  spell text not null,
  as_spell text,
  power double precision default 0 not null,
  scare double precision default 0 not null,
  cast_at timestamp with time zone default now() not null,
  PRIMARY KEY (invasion_id, wizard_id, n),
  FOREIGN KEY (invasion_id) REFERENCES wb.invasions(id) ON DELETE CASCADE,
  FOREIGN KEY (spell) REFERENCES wb.spell_kinds(key),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.tea_chaos (
  key text not null,
  floor text,
  mark text not null,
  text text not null,
  diary text not null,
  PRIMARY KEY (key)
);

create table wb.tea_chaos_seen (
  wizard_id uuid not null,
  key text not null,
  at timestamp with time zone default now() not null,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX tea_chaos_seen_wizard_id_at_idx ON wb.tea_chaos_seen USING btree (wizard_id, at);

create table wb.tea_notes (
  id bigint generated always as identity not null,
  apprentice_id bigint not null,
  day date not null,
  text text not null,
  PRIMARY KEY (id),
  FOREIGN KEY (apprentice_id) REFERENCES wb.apprentices(id) ON DELETE CASCADE
);
CREATE INDEX tea_notes_apprentice_id_day_idx ON wb.tea_notes USING btree (apprentice_id, day);

create table wb.tea_pots (
  id bigint generated always as identity not null,
  from_id uuid not null,
  to_id uuid not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  FOREIGN KEY (from_id) REFERENCES wb.wizards(id) ON DELETE CASCADE,
  FOREIGN KEY (to_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX tea_pots_from_id_to_id_at_idx ON wb.tea_pots USING btree (from_id, to_id, at);

create table wb.titles (
  title text not null,
  used_by uuid,
  used_at timestamp with time zone,
  hold text,
  held_until timestamp with time zone,
  UNIQUE (hold),
  PRIMARY KEY (title),
  FOREIGN KEY (used_by) REFERENCES wb.wizards(id) ON DELETE SET NULL
);

create table wb.tome_chapters (
  wizard_id uuid not null,
  year integer not null,
  month integer not null,
  title text not null,
  prose text not null,
  model text not null,
  made_at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id, year, month),
  FOREIGN KEY (wizard_id, year, month) REFERENCES wb.annals(wizard_id, year, month) ON DELETE CASCADE
);

create table wb.tome_claims (
  wizard_id uuid not null,
  year integer not null,
  month integer not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id, year, month),
  FOREIGN KEY (wizard_id, year, month) REFERENCES wb.annals(wizard_id, year, month) ON DELETE CASCADE
);

create table wb.tower_days (
  wizard_id uuid not null,
  day date not null,
  happening text,
  fallout text,
  fallout_n integer,
  PRIMARY KEY (wizard_id, day),
  FOREIGN KEY (wizard_id) REFERENCES wb.towers(wizard_id) ON DELETE CASCADE
);

create table wb.towers (
  wizard_id uuid not null,
  x integer not null,
  y integer not null,
  placed_at timestamp with time zone default now() not null,
  mana double precision default 20 not null,
  lore double precision default 0 not null,
  odd double precision default 0 not null,
  blades double precision default 0 not null,
  minions double precision default 0 not null,
  tea double precision default 0.7 not null,
  settled_at timestamp with time zone default now() not null,
  building jsonb,
  foreman boolean default false not null,
  conjuring boolean default false not null,
  click_at timestamp with time zone default now() not null,
  queue text[] default '{}'::text[] not null,
  clipboard integer default 0 not null,
  research jsonb,
  levels jsonb default '{}'::jsonb not null,
  archivist boolean default false not null,
  kettle_at timestamp with time zone,
  tea_low_since timestamp with time zone,
  tea_ok_since timestamp with time zone,
  chaos_hour bigint,
  duty_day date,
  duty_id bigint,
  duty_mult double precision default 1 not null,
  party_day date,
  tea_away integer default 0 not null,
  tea_guests integer default 0 not null,
  feast_until timestamp with time zone,
  tea_grace_until timestamp with time zone,
  gear jsonb default '{}'::jsonb not null,
  deeds jsonb default '{}'::jsonb not null,
  study_queue text[] default '{}'::text[] not null,
  reading_list integer default 0 not null,
  threat double precision default 0.6 not null,
  hired integer default 0 not null,
  hired_day date,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE TRIGGER tower_born BEFORE INSERT ON wb.towers FOR EACH ROW EXECUTE FUNCTION wb.tower_born();
CREATE TRIGGER tower_hearth AFTER INSERT ON wb.towers FOR EACH ROW EXECUTE FUNCTION wb.tower_hearth();

create table wb.trait_stats (
  part text not null,
  opt text not null,
  might integer default 0 not null,
  wisdom integer default 0 not null,
  mending integer default 0 not null,
  mischief integer default 0 not null,
  PRIMARY KEY (part, opt)
);

create table wb.upgrades (
  key text not null,
  ord integer not null,
  name text not null,
  does text not null,
  max integer not null,
  needs text[] default '{}'::text[] not null,
  PRIMARY KEY (key)
);

create table wb.visits (
  wizard_id uuid not null,
  day date not null,
  PRIMARY KEY (wizard_id, day),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);

create table wb.wizards (
  id uuid default gen_random_uuid() not null,
  name text not null,
  look jsonb not null,
  spell_hash text not null,
  no_pranks boolean default false not null,
  created_at timestamp with time zone default now() not null,
  last_seen timestamp with time zone default now() not null,
  title text,
  look_changed_at timestamp with time zone,
  school_changed_at timestamp with time zone,
  gentle boolean default false not null,
  away_from timestamp with time zone,
  back_at timestamp with time zone,
  UNIQUE (spell_hash),
  PRIMARY KEY (id)
);

create table wb.work_builds (
  id bigint generated always as identity not null,
  stage text not null,
  need integer not null,
  got integer default 0 not null,
  started_at timestamp with time zone default now() not null,
  filled_at timestamp with time zone,
  opens_at timestamp with time zone,
  opened_at timestamp with time zone,
  UNIQUE (stage),
  PRIMARY KEY (id),
  FOREIGN KEY (stage) REFERENCES wb.work_stages(key),
  CHECK ((need > 0))
);
CREATE UNIQUE INDEX work_builds_one_at_a_time ON wb.work_builds USING btree ((true)) WHERE (opened_at IS NULL);

create table wb.work_gifts (
  build_id bigint not null,
  wizard_id uuid not null,
  carts integer default 0 not null,
  mana bigint default 0 not null,
  lore bigint default 0 not null,
  odd bigint default 0 not null,
  PRIMARY KEY (build_id, wizard_id),
  FOREIGN KEY (build_id) REFERENCES wb.work_builds(id) ON DELETE CASCADE,
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
CREATE INDEX work_gifts_wizard ON wb.work_gifts USING btree (wizard_id);

create table wb.work_stages (
  key text not null,
  work text not null,
  sort integer not null,
  name text not null,
  says text not null,
  UNIQUE (sort),
  PRIMARY KEY (key)
);

create table wb.work_votes (
  wizard_id uuid not null,
  stage text not null,
  at timestamp with time zone default now() not null,
  PRIMARY KEY (wizard_id),
  FOREIGN KEY (stage) REFERENCES wb.work_stages(key),
  FOREIGN KEY (wizard_id) REFERENCES wb.wizards(id) ON DELETE CASCADE
);
