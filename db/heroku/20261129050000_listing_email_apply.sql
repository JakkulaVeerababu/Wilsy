-- Email-to-apply (29 Nov 2026): a job whose own listing asks candidates to email their resume ("send your
-- resume to hr@example.com") takes Easy Apply too: WILSY emails the application to that address. 377 live jobs
-- (27 in India) on 29 Nov 2026. Addresses for privacy, accessibility help or no-reply are never used.
begin;

create or replace function wilsy_private.listing_apply_email(description text)
returns text language sql immutable set search_path to ''
as $$
  select case when e ~* '^(privacy|dpo|gdpr|data|accommodat|accessib|ada|disabilit|no-?reply|do-?not-?reply|support|help|info@.*(gov|nic)\.)'
              or e ~* '\.(png|jpe?g|gif|svg|webp)$' then null else lower(e) end
  from (select substring(description from
    '(?i)(?:send|mail|e-?mail|share|forward|submit)[^@]{0,120}(?:resume|cv)[^@]{0,80}\m([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})') as e) x
$$;

drop function if exists wilsy_private.apply_inbox(bigint);
-- The inbox for a live job: its own (an employer who opted in), its source's (a partner), or the address its
-- listing asks applicants to write to. via says which, for the email's wording. Nothing when there is none.
create function wilsy_private.apply_inbox(p_job_id bigint)
returns table (email text, title text, company text, via text)
language sql stable set search_path to ''
as $$
  select coalesce(own.email, src.email, wilsy_private.listing_apply_email(j.description)), j.title, j.company,
         case when own.email is not null or src.email is not null then 'inbox' else 'listing' end
  from public.jobs j
  left join wilsy_private.apply_inboxes own on own.job_id = j.id
  left join wilsy_private.apply_inboxes src on src.ats_platform = j.ats_platform
  where j.id = p_job_id and j.status = 'published' and (j.expires_at is null or j.expires_at > now())
    and coalesce(own.email, src.email, wilsy_private.listing_apply_email(j.description)) is not null
$$;

commit;
