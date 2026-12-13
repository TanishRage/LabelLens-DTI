do $$ begin
  create type public.scan_status as enum ('pending', 'analyzing', 'completed', 'failed');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.nutrition_reference_basis as enum ('per_100g', 'per_100ml', 'per_serving', 'unknown');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  dietary_preferences text[] not null default '{}',
  ingredients_to_avoid text[] not null default '{}',
  allergen_preferences jsonb not null default '{"alerts":true}'::jsonb,
  vegetarian boolean not null default false,
  vegan boolean not null default false,
  avoid_gluten boolean not null default false,
  avoid_lactose boolean not null default false,
  dashboard_sections jsonb not null default '{"statistics":true,"history":true,"scanShelf":true,"suggestions":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  product_name text not null,
  product_name_hi text,
  brand text,
  brand_hi text,
  category text not null default 'Packaged food',
  country char(2) not null default 'IN' check (country ~ '^[A-Z]{2}$'),
  gtin text check (gtin is null or gtin ~ '^(?:[0-9]{8}|[0-9]{12,14})$'),
  deduplication_key text,
  vegetarian_status text not null default 'uncertain'
    check (vegetarian_status in ('vegetarian', 'non_vegetarian', 'uncertain')),
  vegetarian_mark text not null default 'uncertain'
    check (vegetarian_mark in ('green', 'brown', 'not_detected', 'uncertain')),
  vegetarian_evidence jsonb not null default '[]'::jsonb,
  fssai_licence_number text
    check (fssai_licence_number is null or fssai_licence_number ~ '^[0-9]{14}$'),
  fssai_verification_status text not null default 'not_verified'
    check (fssai_verification_status in ('not_verified', 'verified')),
  source_kind text not null default 'ai_extracted'
    check (source_kind in ('ai_extracted', 'user_submitted', 'external_reference', 'manual_review')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified')),
  verified_source text,
  verified_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    verification_status = 'unverified'
    or (verified_source is not null and verified_at is not null)
  )
);

create unique index if not exists products_gtin_unique
  on public.products (gtin) where gtin is not null;
create unique index if not exists products_deduplication_key_unique
  on public.products (deduplication_key) where deduplication_key is not null;
create index if not exists products_name_brand_search
  on public.products (lower(product_name), lower(coalesce(brand, '')));
create index if not exists products_created_by_idx
  on public.products (created_by);

create table if not exists public.product_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  original_image_path text,
  extracted_text text not null default '',
  corrected_text text not null default '',
  analysis_result jsonb not null,
  scan_status public.scan_status not null default 'completed',
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (
    original_image_path is null
    or original_image_path like user_id::text || '/%'
  )
);

create index if not exists product_scans_user_created_idx
  on public.product_scans (user_id, created_at desc);
create index if not exists product_scans_product_idx
  on public.product_scans (product_id);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  ingredient_name text not null,
  normalized_name text generated always as (
    lower(regexp_replace(ingredient_name, '[^[:alnum:]]', '', 'g'))
  ) stored unique,
  alternate_names text[] not null default '{}',
  ins_number text unique check (ins_number is null or ins_number ~ '^[0-9]{3,4}$'),
  ingredient_category text not null default 'unknown',
  description text,
  source_kind text not null default 'curated_reference'
    check (source_kind in ('curated_reference', 'external_reference', 'user_submitted')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified')),
  created_at timestamptz not null default now()
);

insert into public.ingredients
  (ingredient_name, alternate_names, ins_number, ingredient_category, description, source_kind, verification_status)
values
  ('Monosodium glutamate', array['MSG'], '621', 'flavour_enhancer', 'INS code/name reference; verify product-specific use from its label.', 'curated_reference', 'unverified'),
  ('Citric acid', array['INS 330'], '330', 'acidity_regulator', 'INS code/name reference; verify product-specific use from its label.', 'curated_reference', 'unverified'),
  ('Sodium benzoate', array['INS 211'], '211', 'preservative', 'INS code/name reference; verify product-specific use from its label.', 'curated_reference', 'unverified'),
  ('Lecithins', array['Lecithin'], '322', 'emulsifier', 'INS code/name reference; source may vary by product.', 'curated_reference', 'unverified'),
  ('Sodium carbonates', array['INS 500'], '500', 'leavening_agent', 'INS code/name reference; verify product-specific use from its label.', 'curated_reference', 'unverified'),
  ('Mono- and diglycerides of fatty acids', array['INS 471'], '471', 'emulsifier', 'INS code/name reference; source may vary by product.', 'curated_reference', 'unverified')
on conflict (ins_number) do nothing;

create table if not exists public.product_ingredients (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.product_scans(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  ingredient_name_snapshot text not null,
  original_label_text text not null,
  ingredient_order integer not null check (ingredient_order > 0),
  ingredient_category text not null default 'unknown',
  explanation text not null default '',
  evidence text not null default '',
  source_kind text not null default 'ai_interpretation'
    check (source_kind in ('label_text', 'ai_interpretation')),
  created_at timestamptz not null default now(),
  unique (scan_id, ingredient_order)
);

create index if not exists product_ingredients_scan_idx
  on public.product_ingredients (scan_id, ingredient_order);
create index if not exists product_ingredients_ingredient_idx
  on public.product_ingredients (ingredient_id);

create table if not exists public.nutrition_facts (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.product_scans(id) on delete cascade,
  energy_kcal numeric check (energy_kcal is null or energy_kcal >= 0),
  protein_g numeric check (protein_g is null or protein_g >= 0),
  carbohydrates_g numeric check (carbohydrates_g is null or carbohydrates_g >= 0),
  total_sugars_g numeric check (total_sugars_g is null or total_sugars_g >= 0),
  added_sugars_g numeric check (added_sugars_g is null or added_sugars_g >= 0),
  total_fat_g numeric check (total_fat_g is null or total_fat_g >= 0),
  saturated_fat_g numeric check (saturated_fat_g is null or saturated_fat_g >= 0),
  trans_fat_g numeric check (trans_fat_g is null or trans_fat_g >= 0),
  dietary_fibre_g numeric check (dietary_fibre_g is null or dietary_fibre_g >= 0),
  sodium_mg numeric check (sodium_mg is null or sodium_mg >= 0),
  serving_size text,
  serving_quantity numeric check (serving_quantity is null or serving_quantity > 0),
  serving_unit text check (serving_unit is null or serving_unit in ('g', 'ml', 'other')),
  reference_basis public.nutrition_reference_basis not null default 'unknown',
  label_evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists nutrition_facts_scan_basis_idx
  on public.nutrition_facts (scan_id, reference_basis);

create table if not exists public.product_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scan_a_id uuid not null,
  scan_b_id uuid not null,
  comparison_result jsonb not null,
  created_at timestamptz not null default now(),
  check (scan_a_id <> scan_b_id),
  foreign key (scan_a_id, user_id)
    references public.product_scans(id, user_id) on delete cascade,
  foreign key (scan_b_id, user_id)
    references public.product_scans(id, user_id) on delete cascade
);

create index if not exists product_comparisons_user_created_idx
  on public.product_comparisons (user_id, created_at desc);

create table if not exists public.api_rate_limit_windows (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, action)
);

create or replace function public.labellens_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.labellens_handle_new_user() from public, anon, authenticated;

create trigger labellens_on_auth_user_created
  after insert on auth.users
  for each row execute function public.labellens_handle_new_user();

create or replace function public.labellens_set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger labellens_profiles_updated_at
  before update on public.profiles
  for each row execute function public.labellens_set_updated_at();
create trigger labellens_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.labellens_set_updated_at();
create trigger labellens_products_updated_at
  before update on public.products
  for each row execute function public.labellens_set_updated_at();

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.products enable row level security;
alter table public.product_scans enable row level security;
alter table public.ingredients enable row level security;
alter table public.product_ingredients enable row level security;
alter table public.nutrition_facts enable row level security;
alter table public.product_comparisons enable row level security;
alter table public.api_rate_limit_windows enable row level security;

revoke all on public.profiles, public.user_preferences, public.products,
  public.product_scans, public.ingredients, public.product_ingredients,
  public.nutrition_facts, public.product_comparisons
  from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, updated_at) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select on public.products to authenticated;
grant select on public.product_scans to authenticated;
grant select on public.ingredients, public.product_ingredients, public.nutrition_facts to authenticated;
grant select, insert, update, delete on public.product_comparisons to authenticated;

create policy "Users read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Users manage own preferences"
  on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users read verified or own products"
  on public.products for select to authenticated
  using (verification_status = 'verified' or created_by = (select auth.uid()));
create policy "Users create unverified products"
  on public.products for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and verification_status = 'unverified'
    and source_kind in ('ai_extracted', 'user_submitted')
  );
create policy "Users update own unverified products"
  on public.products for update to authenticated
  using (created_by = (select auth.uid()) and verification_status = 'unverified')
  with check (created_by = (select auth.uid()) and verification_status = 'unverified');
create policy "Users delete own unverified products"
  on public.products for delete to authenticated
  using (created_by = (select auth.uid()) and verification_status = 'unverified');

create policy "Users read own scans"
  on public.product_scans for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users delete own scans"
  on public.product_scans for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Authenticated users read ingredient references"
  on public.ingredients for select to authenticated
  using (true);

create policy "Users read ingredients for own scans"
  on public.product_ingredients for select to authenticated
  using (exists (
    select 1 from public.product_scans s
    where s.id = product_ingredients.scan_id and s.user_id = (select auth.uid())
  ));
create policy "Users read nutrition for own scans"
  on public.nutrition_facts for select to authenticated
  using (exists (
    select 1 from public.product_scans s
    where s.id = nutrition_facts.scan_id and s.user_id = (select auth.uid())
  ));
create policy "Users manage own comparisons"
  on public.product_comparisons for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.api_rate_limit_windows from anon, authenticated;

create or replace function public.labellens_consume_rate_limit(p_action text)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_window_start timestamptz;
  v_count integer;
  v_limit integer := 12;
  v_window_seconds integer := 900;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_action <> 'analyze' then
    raise exception 'Unsupported rate-limit action' using errcode = '22023';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / v_window_seconds) * v_window_seconds
  );

  insert into public.api_rate_limit_windows as current_window
    (user_id, action, window_started_at, request_count)
  values (v_user_id, p_action, v_window_start, 1)
  on conflict (user_id, action) do update
  set window_started_at = excluded.window_started_at,
      request_count = case
        when current_window.window_started_at < excluded.window_started_at then 1
        else current_window.request_count + 1
      end
  returning current_window.window_started_at, current_window.request_count
  into v_window_start, v_count;

  return query select
    v_count <= v_limit,
    greatest(0, ceil(extract(epoch from (v_window_start + make_interval(secs => v_window_seconds) - now())))::integer);
end;
$$;

revoke all on function public.labellens_consume_rate_limit(text) from public, anon;
grant execute on function public.labellens_consume_rate_limit(text) to authenticated;

create or replace function public.labellens_save_scan(
  p_scan_id uuid,
  p_image_path text,
  p_original_text text,
  p_corrected_text text,
  p_analysis jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_product_id uuid;
  v_product_name text;
  v_brand text;
  v_category text;
  v_vegetarian_status text;
  v_vegetarian_mark text;
  v_fssai_number text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_scan_id is null
    or p_image_path is null
    or p_image_path not like v_user_id::text || '/' || p_scan_id::text || '/%'
    or length(coalesce(p_original_text, '')) > 25000
    or length(coalesce(p_corrected_text, '')) > 25000
    or jsonb_typeof(p_analysis) <> 'object'
  then
    raise exception 'Invalid scan payload' using errcode = '22023';
  end if;

  v_product_name := coalesce(nullif(btrim(p_analysis #>> '{facts,productName,value}'), ''), 'Unidentified packaged product');
  v_brand := nullif(btrim(p_analysis #>> '{facts,brand,value}'), '');
  v_category := coalesce(nullif(btrim(p_analysis #>> '{facts,category,value}'), ''), 'Packaged food');
  v_vegetarian_status := coalesce(p_analysis #>> '{facts,vegetarian,status}', 'uncertain');
  v_vegetarian_mark := coalesce(p_analysis #>> '{facts,vegetarian,mark}', 'uncertain');
  v_fssai_number := p_analysis #>> '{facts,fssai,licenceNumber}';
  if v_fssai_number !~ '^[0-9]{14}$' then
    v_fssai_number := null;
  end if;

  insert into public.products (
    product_name, brand, category, country, vegetarian_status, vegetarian_mark,
    vegetarian_evidence, fssai_licence_number, fssai_verification_status,
    source_kind, verification_status, created_by
  )
  values (
    v_product_name, v_brand, v_category, 'IN', v_vegetarian_status, v_vegetarian_mark,
    coalesce(p_analysis #> '{facts,vegetarian,evidence}', '[]'::jsonb),
    v_fssai_number, 'not_verified', 'ai_extracted', 'unverified', v_user_id
  )
  returning id into v_product_id;

  insert into public.product_scans (
    id, user_id, product_id, original_image_path, extracted_text, corrected_text,
    analysis_result, scan_status
  )
  values (
    p_scan_id, v_user_id, v_product_id, p_image_path, coalesce(p_original_text, ''),
    coalesce(p_corrected_text, ''), p_analysis, 'completed'
  );

  insert into public.product_ingredients (
    scan_id, ingredient_id, ingredient_name_snapshot, original_label_text,
    ingredient_order, ingredient_category, explanation, evidence, source_kind
  )
  select
    p_scan_id,
    reference.id,
    coalesce(nullif(item.value ->> 'name', ''), 'Unidentified ingredient'),
    coalesce(item.value ->> 'evidence', ''),
    item.ordinality::integer,
    coalesce(item.value ->> 'category', 'unknown'),
    coalesce(item.value ->> 'explanation', ''),
    coalesce(item.value ->> 'evidence', ''),
    'ai_interpretation'
  from jsonb_array_elements(coalesce(p_analysis #> '{facts,ingredients}', '[]'::jsonb))
    with ordinality as item(value, ordinality)
  left join lateral (
    select i.id
    from public.ingredients i
    where (i.ins_number is not null
      and i.ins_number = nullif(regexp_replace(coalesce(item.value ->> 'additiveCode', ''), '[^0-9]', '', 'g'), ''))
      or i.normalized_name = lower(regexp_replace(coalesce(item.value ->> 'name', ''), '[^[:alnum:]]', '', 'g'))
    limit 1
  ) as reference on true;

  insert into public.nutrition_facts (
    scan_id, energy_kcal, protein_g, carbohydrates_g, total_sugars_g,
    added_sugars_g, total_fat_g, saturated_fat_g, trans_fat_g,
    dietary_fibre_g, sodium_mg, serving_size, serving_quantity,
    serving_unit, reference_basis, label_evidence
  )
  select
    p_scan_id,
    nullif(table_value.value #>> '{values,energyKcal,value}', '')::numeric,
    nullif(table_value.value #>> '{values,proteinG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,carbohydratesG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,totalSugarsG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,addedSugarsG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,totalFatG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,saturatedFatG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,transFatG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,dietaryFibreG,value}', '')::numeric,
    nullif(table_value.value #>> '{values,sodiumMg,value}', '')::numeric,
    nullif(table_value.value ->> 'servingSize', ''),
    case when serving.parsed is not null then serving.parsed[1]::numeric end,
    case
      when serving.parsed is null then null
      when serving.parsed[3] in ('g', 'gm', 'grams') then 'g'
      when serving.parsed[3] in ('ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres') then 'ml'
      else 'other'
    end,
    coalesce(table_value.value ->> 'basis', 'unknown')::public.nutrition_reference_basis,
    jsonb_build_object(
      'table', coalesce(table_value.value -> 'evidence', 'null'::jsonb),
      'values', coalesce(table_value.value -> 'values', '{}'::jsonb)
    )
  from jsonb_array_elements(coalesce(p_analysis #> '{facts,nutritionTables}', '[]'::jsonb))
    with ordinality as table_value(value, ordinality)
  left join lateral (
    select regexp_match(
      lower(trim(coalesce(table_value.value ->> 'servingSize', ''))),
      '^([0-9]+([.][0-9]+)?)\s*(g|gm|grams|ml|milliliter|milliliters|millilitre|millilitres)$'
    ) as parsed
  ) as serving on true;

  return p_scan_id;
end;
$$;

revoke all on function public.labellens_save_scan(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.labellens_save_scan(uuid, text, text, text, jsonb) to authenticated;

create or replace function public.labellens_delete_scan(p_scan_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_product_id uuid;
  v_image_path text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select product_id, original_image_path
    into v_product_id, v_image_path
  from public.product_scans
  where id = p_scan_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Scan not found' using errcode = 'P0002';
  end if;

  delete from public.product_scans
  where id = p_scan_id and user_id = v_user_id;

  if v_product_id is not null then
    delete from public.products p
    where p.id = v_product_id
      and p.created_by = v_user_id
      and p.verification_status = 'unverified'
      and not exists (select 1 from public.product_scans s where s.product_id = p.id);
  end if;

  return v_image_path;
end;
$$;

revoke all on function public.labellens_delete_scan(uuid) from public, anon;
grant execute on function public.labellens_delete_scan(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-labels', 'product-labels', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

do $$
declare
  v_bucket storage.buckets%rowtype;
begin
  select * into v_bucket from storage.buckets where id = 'product-labels';
  if v_bucket.public
    or v_bucket.name <> 'product-labels'
    or v_bucket.file_size_limit <> 3145728
    or v_bucket.allowed_mime_types is null
    or not (v_bucket.allowed_mime_types @> array['image/jpeg', 'image/png', 'image/webp'])
  then
    raise exception 'Existing product-labels bucket has incompatible privacy or upload restrictions; review it before applying this migration.';
  end if;
end;
$$;

create policy "Users read own product label images"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'product-labels'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users upload own product label images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-labels'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );
create policy "Users update own product label images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'product-labels'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'product-labels'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users delete own product label images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-labels'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
