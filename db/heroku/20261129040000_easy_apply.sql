-- Easy Apply (29 Nov 2026): an application sent from WILSY goes by email to an inbox the employer or partner
-- agreed to. WILSY keeps no resume and no contact details: only hashes, to stop duplicates and floods.
-- Inboxes are added by WILSY's founder with collectors/apply-inbox.mjs after checking who owns the address.
begin;

create table if not exists wilsy_private.apply_inboxes (
  id bigserial primary key,
  job_id bigint references public.jobs(id) on delete cascade,  -- one job (an employer who opted in)
  ats_platform text,                                           -- or every live job from one source (a partner)
  email text not null check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' and length(email) <= 200),
  note text,
  created_at timestamptz not null default now(),
  check ((job_id is null) <> (ats_platform is null))
);
create unique index if not exists apply_inboxes_job on wilsy_private.apply_inboxes (job_id) where job_id is not null;
create unique index if not exists apply_inboxes_platform on wilsy_private.apply_inboxes (ats_platform) where ats_platform is not null;

create table if not exists wilsy_private.apply_log (
  id bigserial primary key,
  job_id bigint not null,
  applicant_hash text not null,  -- sha-256 of the applicant's email with a secret
  ip_hash text not null,         -- sha-256 of the sender's IP address with a secret
  created_at timestamptz not null default now()
);
create unique index if not exists apply_log_once on wilsy_private.apply_log (job_id, applicant_hash);
create index if not exists apply_log_ip on wilsy_private.apply_log (ip_hash, created_at);

-- The inbox for a live job: its own, else its source's. Null when the job takes no Easy Apply applications.
create or replace function wilsy_private.apply_inbox(p_job_id bigint)
returns table (email text, title text, company text)
language sql stable set search_path to ''
as $$
  select coalesce(own.email, src.email), j.title, j.company
  from public.jobs j
  left join wilsy_private.apply_inboxes own on own.job_id = j.id
  left join wilsy_private.apply_inboxes src on src.ats_platform = j.ats_platform
  where j.id = p_job_id and j.status = 'published' and (j.expires_at is null or j.expires_at > now())
    and coalesce(own.email, src.email) is not null
$$;

-- The log is only for limits: entries older than 90 days are removed by the apply handler.
commit;
