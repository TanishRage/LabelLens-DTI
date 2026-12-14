create table public.scans (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  original_image_path text,
  extracted_text text not null default '',
  corrected_text text not null default '',
  scan_status public.scan_status not null default 'completed',
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (
    original_image_path is null
    or original_image_path like user_id::text || '/%'
  )
);

create index scans_user_created_idx
  on public.scans (user_id, created_at desc);
create index scans_product_idx
  on public.scans (product_id);

create table public.analysis_results (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null,
  user_id uuid not null,
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now(),
  unique (scan_id),
  foreign key (scan_id, user_id)
    references public.scans(id, user_id) on delete cascade
);

create index analysis_results_user_created_idx
  on public.analysis_results (user_id, created_at desc);

alter table public.scans enable row level security;
alter table public.analysis_results enable row level security;

revoke all on public.scans, public.analysis_results
  from public, anon, authenticated;
grant select on public.scans, public.analysis_results to authenticated;

create policy "Users read own scans"
  on public.scans for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users read own analysis results"
  on public.analysis_results for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.labellens_mirror_scan_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.scans (
    id, user_id, product_id, original_image_path, extracted_text,
    corrected_text, scan_status, created_at
  )
  values (
    new.id, new.user_id, new.product_id, new.original_image_path,
    new.extracted_text, new.corrected_text, new.scan_status, new.created_at
  )
  on conflict (id) do nothing;

  insert into public.analysis_results (scan_id, user_id, result, created_at)
  values (new.id, new.user_id, new.analysis_result, new.created_at)
  on conflict (scan_id) do nothing;

  return new;
end;
$$;

revoke all on function public.labellens_mirror_scan_insert()
  from public, anon, authenticated;

create trigger labellens_mirror_scan_insert
  after insert on public.product_scans
  for each row execute function public.labellens_mirror_scan_insert();

create or replace function public.labellens_mirror_scan_delete()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.scans
  where id = old.id and user_id = old.user_id;
  return old;
end;
$$;

revoke all on function public.labellens_mirror_scan_delete()
  from public, anon, authenticated;

create trigger labellens_mirror_scan_delete
  after delete on public.product_scans
  for each row execute function public.labellens_mirror_scan_delete();

insert into public.scans (
  id, user_id, product_id, original_image_path, extracted_text,
  corrected_text, scan_status, created_at
)
select
  id, user_id, product_id, original_image_path, extracted_text,
  corrected_text, scan_status, created_at
from public.product_scans
on conflict (id) do nothing;

insert into public.analysis_results (scan_id, user_id, result, created_at)
select id, user_id, analysis_result, created_at
from public.product_scans
on conflict (scan_id) do nothing;
