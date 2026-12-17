-- Medi Lexi · weekly review packets.
--
-- REVIEW_STAGE.md (confirmed 2026-12-17): every entry gets reviewed, new and
-- shipped, in packets sized to about 30 minutes of the reviewer's time, with the
-- doubtful entries highlighted. These two tables are that system:
--
--   review_packets  one row per packet handed to a reviewer. `en_hs` freezes the
--                   packet's entries at creation, so a later data change can't
--                   reshuffle a packet half-way through.
--   review_results  one row per (packet, entry) judged. Re-sending overwrites
--                   (upsert on packet_id + en_h), so the newest verdict wins.
--
-- Coverage of the whole glossary = distinct en_h in review_results per lang.
-- `elapsed_sec` is the reviewer's measured active time, used to calibrate the
-- 2 min / 30 s weights after Sage's first Korean packets.
--
-- Run once in the Supabase SQL editor (Dashboard -> SQL -> New query), after
-- 0001-0003.

create table if not exists public.review_packets (
  id            uuid primary key default gen_random_uuid(),
  lang          text        not null,           -- fr | ko | es | ja
  no            integer     not null,           -- packet number within the language, from 1
  en_hs         text[]      not null,           -- the entries, in review order
  hl_count      integer     not null default 0, -- how many of them are highlighted
  est_minutes   numeric     not null,           -- estimate from the weights at creation
  elapsed_sec   integer,                        -- measured active time, set on completion
  created_at    timestamptz not null default now(),
  completed_at  timestamptz                     -- NULL while the packet is open
);

-- One packet number per language; two clicks racing for "next packet" can't
-- both win.
create unique index if not exists review_packets_lang_no_idx
  on public.review_packets (lang, no);

create table if not exists public.review_results (
  id          uuid primary key default gen_random_uuid(),
  packet_id   uuid        not null references public.review_packets (id) on delete cascade,
  lang        text        not null,
  en_h        text        not null,
  verdict     text        not null check (verdict in ('ok', 'fix', 'note')),
  h           text,                             -- corrected head, only if changed
  l           text,                             -- corrected lay term, only if changed
  d           text,                             -- corrected definition, only if changed
  note        text,
  updated_at  timestamptz not null default now()
);

create unique index if not exists review_results_packet_enh_idx
  on public.review_results (packet_id, en_h);
create index if not exists review_results_lang_enh_idx
  on public.review_results (lang, en_h);

comment on table public.review_packets is
  'Weekly review packets. Server-only: read/written with the service-role key.';
comment on table public.review_results is
  'Per-entry review verdicts. Server-only: read/written with the service-role key.';

-- Deny-all RLS with zero policies, same posture as submissions and review_items.
alter table public.review_packets enable row level security;
alter table public.review_results enable row level security;
