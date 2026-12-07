create table public.departments (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(btrim(name)) > 0),
    name_key text not null unique,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.job_titles (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(btrim(name)) > 0),
    name_key text not null unique,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.ai_categories (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    name_fa text not null check (length(btrim(name_fa)) > 0),
    name_en text,
    description text,
    sort_order integer not null default 0,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.ai_services (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    category_id uuid not null references public.ai_categories(id) on delete restrict,
    name_fa text not null check (length(btrim(name_fa)) > 0),
    name_en text not null check (length(btrim(name_en)) > 0),
    name_key text not null unique,
    logo_url text,
    description text,
    website_url text,
    features_applicable boolean not null default true,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.ai_features (
    id uuid primary key default gen_random_uuid(),
    service_id uuid not null references public.ai_services(id) on delete restrict,
    name_fa text not null check (length(btrim(name_fa)) > 0),
    name_en text,
    name_key text not null,
    description text,
    source_url text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ai_features_service_name_unique unique (service_id, name_key),
    constraint ai_features_service_id_unique unique (service_id, id)
);

create table public.ai_plans (
    id uuid primary key default gen_random_uuid(),
    service_id uuid not null references public.ai_services(id) on delete restrict,
    name_fa text not null check (length(btrim(name_fa)) > 0),
    name_en text,
    name_key text not null,
    plan_type text not null check (plan_type in ('free', 'paid', 'organization', 'education', 'other')),
    is_active boolean not null default true,
    price_amount numeric(14, 2) check (price_amount is null or price_amount >= 0),
    currency char(3),
    billing_period text check (billing_period is null or billing_period in ('monthly', 'annual', 'one_time', 'usage_based')),
    comparison_group text,
    tier_rank integer check (tier_rank is null or tier_rank >= 0),
    source_url text,
    price_verified_at date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ai_plans_service_name_unique unique (service_id, name_key),
    constraint ai_plans_service_id_unique unique (service_id, id),
    constraint ai_plans_price_currency_check check (
        (price_amount is null and currency is null and billing_period is null)
        or (price_amount is not null and currency is not null and billing_period is not null)
    ),
    constraint ai_plans_comparison_unique unique (service_id, comparison_group, tier_rank)
);

create table public.usage_purposes (
    id uuid primary key default gen_random_uuid(),
    name_fa text not null check (length(btrim(name_fa)) > 0),
    name_en text,
    name_key text not null unique,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.employees (
    id uuid primary key default gen_random_uuid(),
    full_name text not null check (length(btrim(full_name)) > 0),
    department_id uuid references public.departments(id) on delete restrict,
    job_title_id uuid references public.job_titles(id) on delete restrict,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index employees_full_name_search_idx on public.employees using btree (full_name);
create index employees_department_idx on public.employees (department_id);
create index employees_job_title_idx on public.employees (job_title_id);

create table public.interviews (
    id uuid primary key default gen_random_uuid(),
    employee_id uuid not null unique references public.employees(id) on delete cascade,
    status text not null default 'draft' check (status in ('draft', 'completed')),
    confirmed_no_ai_need boolean not null default false,
    version integer not null default 1 check (version > 0),
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint interviews_completion_time_check check (
        (status = 'draft' and completed_at is null)
        or (status = 'completed' and completed_at is not null)
    )
);
create index interviews_status_updated_idx on public.interviews (status, updated_at desc);

create table public.interview_ai_services (
    id uuid primary key default gen_random_uuid(),
    interview_id uuid not null references public.interviews(id) on delete cascade,
    service_id uuid not null references public.ai_services(id) on delete restrict,
    usage_type text check (usage_type is null or usage_type in (
        'work_only', 'mostly_work', 'equal_work_personal', 'mostly_personal', 'personal_only', 'not_using'
    )),
    future_need_status text check (future_need_status is null or future_need_status in ('needed', 'not_needed', 'unknown')),
    current_feature_status text check (current_feature_status is null or current_feature_status in (
        'specific', 'general', 'unknown', 'not_applicable'
    )),
    future_feature_status text check (future_feature_status is null or future_feature_status in (
        'specific', 'general', 'unknown', 'not_applicable'
    )),
    current_plan_status text check (current_plan_status is null or current_plan_status in (
        'selected_plan', 'not_used', 'unknown', 'other'
    )),
    current_plan_id uuid,
    current_plan_other text,
    current_plan_payer text check (current_plan_payer is null or current_plan_payer in (
        'employee', 'company', 'other_org', 'unknown'
    )),
    company_funding_request text check (company_funding_request is null or company_funding_request in (
        'requested', 'not_requested', 'unknown'
    )),
    requested_plan_status text check (requested_plan_status is null or requested_plan_status in (
        'selected_plan', 'free_sufficient', 'not_needed', 'unknown', 'other'
    )),
    requested_plan_id uuid,
    requested_plan_other text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint interview_service_unique unique (interview_id, service_id),
    constraint interview_service_id_service_unique unique (id, service_id),
    constraint current_plan_matches_service_fk foreign key (service_id, current_plan_id)
        references public.ai_plans(service_id, id) on delete restrict,
    constraint requested_plan_matches_service_fk foreign key (service_id, requested_plan_id)
        references public.ai_plans(service_id, id) on delete restrict,
    constraint current_plan_state_consistency check (
        (current_plan_status = 'selected_plan' and current_plan_id is not null and current_plan_other is null)
        or (current_plan_status = 'other' and current_plan_id is null and nullif(btrim(current_plan_other), '') is not null)
        or (current_plan_status in ('not_used', 'unknown') and current_plan_id is null and current_plan_other is null)
        or (current_plan_status is null and current_plan_id is null and current_plan_other is null)
    ),
    constraint requested_plan_state_consistency check (
        (requested_plan_status = 'selected_plan' and requested_plan_id is not null and requested_plan_other is null)
        or (requested_plan_status = 'other' and requested_plan_id is null and nullif(btrim(requested_plan_other), '') is not null)
        or (requested_plan_status in ('free_sufficient', 'not_needed', 'unknown') and requested_plan_id is null and requested_plan_other is null)
        or (requested_plan_status is null and requested_plan_id is null and requested_plan_other is null)
    ),
    constraint future_need_requested_plan_consistency check (
        future_need_status is null
        or (future_need_status = 'not_needed' and (requested_plan_status is null or requested_plan_status = 'not_needed'))
        or (future_need_status = 'needed' and requested_plan_status is distinct from 'not_needed')
        or future_need_status = 'unknown'
    ),
    constraint payer_funding_response_consistency check (
        company_funding_request is null or current_plan_payer = 'employee'
    )
);
create index interview_ai_services_interview_idx on public.interview_ai_services (interview_id);
create index interview_ai_services_service_idx on public.interview_ai_services (service_id);
create index interview_ai_services_future_need_idx on public.interview_ai_services (future_need_status);
create index interview_ai_services_requested_plan_idx on public.interview_ai_services (requested_plan_id);

create table public.interview_service_features (
    interview_service_id uuid not null,
    service_id uuid not null,
    feature_id uuid not null,
    intent text not null check (intent in ('used', 'needed')),
    created_at timestamptz not null default now(),
    primary key (interview_service_id, feature_id, intent),
    constraint answer_feature_service_fk foreign key (interview_service_id, service_id)
        references public.interview_ai_services(id, service_id) on delete cascade,
    constraint answer_feature_catalog_service_fk foreign key (service_id, feature_id)
        references public.ai_features(service_id, id) on delete restrict
);
create index interview_service_features_feature_idx on public.interview_service_features (feature_id);

create table public.interview_service_purposes (
    interview_service_id uuid not null references public.interview_ai_services(id) on delete cascade,
    purpose_id uuid not null references public.usage_purposes(id) on delete restrict,
    intent text not null check (intent in ('used', 'needed')),
    created_at timestamptz not null default now(),
    primary key (interview_service_id, purpose_id, intent)
);
create index interview_service_purposes_purpose_idx on public.interview_service_purposes (purpose_id);

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if coalesce(current_setting('app.restore_mode', true), '') = 'on' then
        return new;
    end if;
    new.updated_at = now();
    return new;
end;
$$;
revoke all on function private.touch_updated_at() from public;

do $$
declare
    table_name text;
begin
    foreach table_name in array array[
        'departments', 'job_titles', 'ai_categories', 'ai_services', 'ai_features', 'ai_plans',
        'usage_purposes', 'employees', 'interviews', 'interview_ai_services'
    ] loop
        execute format('create trigger %I_touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()', table_name, table_name);
    end loop;
end;
$$;

create or replace function private.validate_completed_interview()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    response record;
    selected_plan_type text;
    features_enabled boolean;
begin
    if new.status <> 'completed' then
        return new;
    end if;

    if new.completed_at is null then
        new.completed_at = now();
    end if;

    if new.confirmed_no_ai_need then
        if exists (select 1 from public.interview_ai_services s where s.interview_id = new.id) then
            raise exception 'A no-needs interview cannot include selected services' using errcode = '23514';
        end if;
        return new;
    end if;

    if not exists (select 1 from public.interview_ai_services s where s.interview_id = new.id) then
        raise exception 'Confirm no AI use/need or add at least one service' using errcode = '23514';
    end if;

    for response in
        select s.*
        from public.interview_ai_services s
        where s.interview_id = new.id
    loop
        if response.usage_type is null or response.future_need_status is null
           or response.current_plan_status is null or response.requested_plan_status is null then
            raise exception 'A service response is incomplete' using errcode = '23514';
        end if;
        if response.usage_type = 'not_using' and response.future_need_status = 'not_needed' then
            raise exception 'Remove a service that is neither used nor needed' using errcode = '23514';
        end if;
        if response.future_need_status = 'needed' and response.requested_plan_status = 'not_needed' then
            raise exception 'A needed service cannot be marked not needed for work' using errcode = '23514';
        end if;
        if response.future_need_status = 'not_needed' and response.requested_plan_status <> 'not_needed' then
            raise exception 'Requested plan must match the explicit no-need answer' using errcode = '23514';
        end if;
        if response.current_plan_status = 'selected_plan' then
            select p.plan_type into selected_plan_type
            from public.ai_plans p
            where p.id = response.current_plan_id and p.service_id = response.service_id;
            if selected_plan_type in ('paid', 'organization', 'education') and response.current_plan_payer is null then
                raise exception 'Paid current plans require a payer answer' using errcode = '23514';
            end if;
            if selected_plan_type not in ('paid', 'organization', 'education') and response.current_plan_payer is not null then
                raise exception 'Payer is only collected for paid current plans' using errcode = '23514';
            end if;
            if selected_plan_type not in ('paid', 'organization', 'education') and response.company_funding_request is not null then
                raise exception 'Funding request is only collected for paid current plans' using errcode = '23514';
            end if;
        elsif response.current_plan_payer is not null or response.company_funding_request is not null then
            raise exception 'Payer answer requires a selected current plan' using errcode = '23514';
        end if;
        if response.current_plan_payer = 'employee' and response.company_funding_request is null then
            raise exception 'Employee-paid subscriptions require the company funding answer' using errcode = '23514';
        end if;

        select s.features_applicable into features_enabled
        from public.ai_services s where s.id = response.service_id;
        if not features_enabled and (
            response.current_feature_status is distinct from 'not_applicable'
            or response.future_feature_status is distinct from 'not_applicable'
        ) then
            raise exception 'This service does not collect feature answers' using errcode = '23514';
        end if;
        if features_enabled and response.usage_type = 'not_using'
           and response.current_feature_status is distinct from 'not_applicable' then
            raise exception 'Unused services cannot have current feature answers' using errcode = '23514';
        end if;
        if features_enabled and response.future_need_status <> 'needed'
           and response.future_feature_status is distinct from 'not_applicable' then
            raise exception 'A service without a future need cannot have future feature answers' using errcode = '23514';
        end if;
        if features_enabled and response.usage_type <> 'not_using' and response.current_feature_status is null then
            raise exception 'Current feature answer is incomplete' using errcode = '23514';
        end if;
        if features_enabled and response.future_need_status = 'needed' and response.future_feature_status is null then
            raise exception 'Future feature answer is incomplete' using errcode = '23514';
        end if;
        if response.current_feature_status = 'specific' and not exists (
            select 1 from public.interview_service_features f
            where f.interview_service_id = response.id and f.intent = 'used'
        ) then
            raise exception 'Select at least one current feature or choose general/unknown' using errcode = '23514';
        end if;
        if response.future_feature_status = 'specific' and not exists (
            select 1 from public.interview_service_features f
            where f.interview_service_id = response.id and f.intent = 'needed'
        ) then
            raise exception 'Select at least one future feature or choose general/unknown' using errcode = '23514';
        end if;
        if response.current_feature_status is distinct from 'specific' and exists (
            select 1 from public.interview_service_features f
            where f.interview_service_id = response.id and f.intent = 'used'
        ) then
            raise exception 'Current feature rows conflict with the feature answer state' using errcode = '23514';
        end if;
        if response.future_feature_status is distinct from 'specific' and exists (
            select 1 from public.interview_service_features f
            where f.interview_service_id = response.id and f.intent = 'needed'
        ) then
            raise exception 'Future feature rows conflict with the feature answer state' using errcode = '23514';
        end if;
        if response.usage_type <> 'not_using' and not exists (
            select 1 from public.interview_service_purposes p
            where p.interview_service_id = response.id and p.intent = 'used'
        ) then
            raise exception 'Select at least one current use purpose' using errcode = '23514';
        end if;
        if response.future_need_status = 'needed' and not exists (
            select 1 from public.interview_service_purposes p
            where p.interview_service_id = response.id and p.intent = 'needed'
        ) then
            raise exception 'Select at least one future need purpose' using errcode = '23514';
        end if;
        if exists (
            select 1 from public.interview_service_features f
            where f.interview_service_id = response.id
              and ((f.intent = 'used' and response.usage_type = 'not_using')
                or (f.intent = 'needed' and response.future_need_status <> 'needed'))
        ) then
            raise exception 'Feature intent conflicts with usage or future need answers' using errcode = '23514';
        end if;
    end loop;

    return new;
end;
$$;
revoke all on function private.validate_completed_interview() from public;

create trigger interviews_validate_completion
    before insert or update on public.interviews
    for each row execute function private.validate_completed_interview();

create or replace function private.touch_parent_interview_for_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    parent_interview_id uuid;
    service_answer_id uuid;
begin
    if coalesce(current_setting('app.restore_mode', true), '') = 'on' then
        if tg_op = 'DELETE' then return old; end if;
        return new;
    end if;
    if tg_table_name = 'interview_ai_services' then
        parent_interview_id = case when tg_op = 'DELETE' then old.interview_id else new.interview_id end;
    else
        service_answer_id = case when tg_op = 'DELETE' then old.interview_service_id else new.interview_service_id end;
        select s.interview_id into parent_interview_id
        from public.interview_ai_services s where s.id = service_answer_id;
    end if;

    if parent_interview_id is not null then
        update public.interviews set updated_at = now() where id = parent_interview_id;
    end if;
    if tg_op = 'DELETE' then return old; end if;
    return new;
end;
$$;
revoke all on function private.touch_parent_interview_for_answer() from public;

create trigger answer_services_touch_parent
    after insert or update or delete on public.interview_ai_services
    for each row execute function private.touch_parent_interview_for_answer();
create trigger answer_features_touch_parent
    after insert or update or delete on public.interview_service_features
    for each row execute function private.touch_parent_interview_for_answer();
create trigger answer_purposes_touch_parent
    after insert or update or delete on public.interview_service_purposes
    for each row execute function private.touch_parent_interview_for_answer();

create or replace function public.save_interview(
    p_employee_id uuid,
    p_expected_version integer,
    p_employee jsonb,
    p_confirmed_no_ai_need boolean,
    p_status text,
    p_services jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    interview_row public.interviews%rowtype;
    service_answer jsonb;
    feature_answer jsonb;
    purpose_answer jsonb;
    service_answer_id uuid;
begin
    if not (select private.is_admin()) then
        raise exception 'Administrator access required' using errcode = '42501';
    end if;
    if p_status not in ('draft', 'completed') then
        raise exception 'Invalid interview status' using errcode = '22023';
    end if;
    if jsonb_typeof(p_employee) <> 'object' or jsonb_typeof(p_services) <> 'array' then
        raise exception 'Invalid interview payload' using errcode = '22023';
    end if;

    update public.employees
       set full_name = p_employee ->> 'full_name',
           department_id = nullif(p_employee ->> 'department_id', '')::uuid,
           job_title_id = nullif(p_employee ->> 'job_title_id', '')::uuid
     where id = p_employee_id;
    if not found then
        raise exception 'Employee not found' using errcode = 'P0002';
    end if;

    select * into interview_row
      from public.interviews
     where employee_id = p_employee_id
     for update;
    if not found then
        raise exception 'Interview not found' using errcode = 'P0002';
    end if;
    if interview_row.version <> p_expected_version then
        raise exception 'Interview changed on another device' using errcode = '40001';
    end if;

    update public.interviews
       set status = 'draft', confirmed_no_ai_need = false, completed_at = null,
           version = version + 1, updated_at = now()
     where id = interview_row.id;

    delete from public.interview_ai_services where interview_id = interview_row.id;

    for service_answer in select value from jsonb_array_elements(p_services) as items(value) loop
        insert into public.interview_ai_services (
            interview_id, service_id, usage_type, future_need_status,
            current_feature_status, future_feature_status,
            current_plan_status, current_plan_id, current_plan_other, current_plan_payer,
            company_funding_request, requested_plan_status, requested_plan_id, requested_plan_other
        ) values (
            interview_row.id,
            (service_answer ->> 'service_id')::uuid,
            service_answer ->> 'usage_type',
            service_answer ->> 'future_need_status',
            service_answer ->> 'current_feature_status',
            service_answer ->> 'future_feature_status',
            service_answer ->> 'current_plan_status',
            nullif(service_answer ->> 'current_plan_id', '')::uuid,
            service_answer ->> 'current_plan_other',
            service_answer ->> 'current_plan_payer',
            service_answer ->> 'company_funding_request',
            service_answer ->> 'requested_plan_status',
            nullif(service_answer ->> 'requested_plan_id', '')::uuid,
            service_answer ->> 'requested_plan_other'
        ) returning id into service_answer_id;

        for feature_answer in
            select value from jsonb_array_elements(coalesce(service_answer -> 'features', '[]'::jsonb)) as items(value)
        loop
            insert into public.interview_service_features (interview_service_id, service_id, feature_id, intent)
            values (
                service_answer_id,
                (service_answer ->> 'service_id')::uuid,
                (feature_answer ->> 'feature_id')::uuid,
                feature_answer ->> 'intent'
            );
        end loop;

        for purpose_answer in
            select value from jsonb_array_elements(coalesce(service_answer -> 'purposes', '[]'::jsonb)) as items(value)
        loop
            insert into public.interview_service_purposes (interview_service_id, purpose_id, intent)
            values (service_answer_id, (purpose_answer ->> 'purpose_id')::uuid, purpose_answer ->> 'intent');
        end loop;
    end loop;

    update public.interviews
       set status = p_status,
           confirmed_no_ai_need = p_confirmed_no_ai_need,
           completed_at = case when p_status = 'completed' then now() else null end
     where id = interview_row.id;

    return jsonb_build_object(
        'interview_id', interview_row.id,
        'employee_id', p_employee_id,
        'status', p_status,
        'version', interview_row.version + 1
    );
end;
$$;

create or replace function public.create_employee_with_interview(
    p_full_name text,
    p_department_id uuid default null,
    p_job_title_id uuid default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    employee_row public.employees%rowtype;
    interview_row public.interviews%rowtype;
begin
    if not (select private.is_admin()) then
        raise exception 'Administrator access required' using errcode = '42501';
    end if;

    insert into public.employees (full_name, department_id, job_title_id)
    values (p_full_name, p_department_id, p_job_title_id)
    returning * into employee_row;

    insert into public.interviews (employee_id)
    values (employee_row.id)
    returning * into interview_row;

    return to_jsonb(employee_row) || jsonb_build_object('interview', to_jsonb(interview_row));
end;
$$;

revoke all on function public.create_employee_with_interview(text, uuid, uuid) from public, anon;
grant execute on function public.create_employee_with_interview(text, uuid, uuid) to authenticated;

revoke all on function public.save_interview(uuid, integer, jsonb, boolean, text, jsonb) from public, anon;
grant execute on function public.save_interview(uuid, integer, jsonb, boolean, text, jsonb) to authenticated;

create or replace function public.restore_full_backup(p_backup jsonb, p_confirm boolean)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    source_interview record;
begin
    if not (select private.is_admin()) then
        raise exception 'Administrator access required' using errcode = '42501';
    end if;
    if p_confirm is distinct from true then
        raise exception 'Explicit restore confirmation is required' using errcode = '22023';
    end if;
    if p_backup ->> 'schema_version' is distinct from '1' then
        raise exception 'Unsupported backup schema version' using errcode = '22023';
    end if;
    if jsonb_typeof(p_backup -> 'tables') is distinct from 'object' then
        raise exception 'Backup tables object is missing' using errcode = '22023';
    end if;
    if jsonb_typeof(p_backup #> '{tables,departments}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,job_titles}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,ai_categories}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,ai_services}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,ai_features}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,ai_plans}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,usage_purposes}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,employees}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,interviews}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,interview_ai_services}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,interview_service_features}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,interview_service_purposes}') is distinct from 'array'
       or jsonb_typeof(p_backup #> '{tables,app_settings}') is distinct from 'array' then
        raise exception 'Backup is missing one or more complete data tables' using errcode = '22023';
    end if;

    perform set_config('app.restore_mode', 'on', true);
    delete from public.interview_service_features;
    delete from public.interview_service_purposes;
    delete from public.interview_ai_services;
    delete from public.interviews;
    delete from public.employees;
    delete from public.ai_plans;
    delete from public.ai_features;
    delete from public.ai_services;
    delete from public.ai_categories;
    delete from public.usage_purposes;
    delete from public.job_titles;
    delete from public.departments;
    delete from public.app_settings;

    insert into public.departments select * from jsonb_populate_recordset(null::public.departments, p_backup #> '{tables,departments}');
    insert into public.job_titles select * from jsonb_populate_recordset(null::public.job_titles, p_backup #> '{tables,job_titles}');
    insert into public.ai_categories select * from jsonb_populate_recordset(null::public.ai_categories, p_backup #> '{tables,ai_categories}');
    insert into public.ai_services select * from jsonb_populate_recordset(null::public.ai_services, p_backup #> '{tables,ai_services}');
    insert into public.ai_features select * from jsonb_populate_recordset(null::public.ai_features, p_backup #> '{tables,ai_features}');
    insert into public.ai_plans select * from jsonb_populate_recordset(null::public.ai_plans, p_backup #> '{tables,ai_plans}');
    insert into public.usage_purposes select * from jsonb_populate_recordset(null::public.usage_purposes, p_backup #> '{tables,usage_purposes}');
    insert into public.employees select * from jsonb_populate_recordset(null::public.employees, p_backup #> '{tables,employees}');

    insert into public.interviews (id, employee_id, status, confirmed_no_ai_need, version, completed_at, created_at, updated_at)
    select source.id, source.employee_id, 'draft', source.confirmed_no_ai_need,
           source.version, null, source.created_at, source.updated_at
      from jsonb_populate_recordset(null::public.interviews, p_backup #> '{tables,interviews}') as source;
    insert into public.interview_ai_services
    select * from jsonb_populate_recordset(null::public.interview_ai_services, p_backup #> '{tables,interview_ai_services}');
    insert into public.interview_service_features
    select * from jsonb_populate_recordset(null::public.interview_service_features, p_backup #> '{tables,interview_service_features}');
    insert into public.interview_service_purposes
    select * from jsonb_populate_recordset(null::public.interview_service_purposes, p_backup #> '{tables,interview_service_purposes}');

    for source_interview in
        select source.id, source.status, source.confirmed_no_ai_need, source.version, source.completed_at, source.updated_at
          from jsonb_populate_recordset(null::public.interviews, p_backup #> '{tables,interviews}') as source
    loop
        update public.interviews
           set status = source_interview.status,
               confirmed_no_ai_need = source_interview.confirmed_no_ai_need,
               version = source_interview.version,
               completed_at = source_interview.completed_at,
               updated_at = source_interview.updated_at
         where id = source_interview.id;
    end loop;

    insert into public.app_settings (key, value, updated_by, created_at, updated_at)
    select source.key, source.value, (select auth.uid()), source.created_at, source.updated_at
      from jsonb_populate_recordset(null::public.app_settings, p_backup #> '{tables,app_settings}') as source;

    perform set_config('app.restore_mode', 'off', true);
    return jsonb_build_object('restored', true, 'schema_version', 1);
end;
$$;

revoke all on function public.restore_full_backup(jsonb, boolean) from public, anon;
grant execute on function public.restore_full_backup(jsonb, boolean) to authenticated;

do $$
declare
    table_name text;
begin
    foreach table_name in array array[
        'departments', 'job_titles', 'ai_categories', 'ai_services', 'ai_features', 'ai_plans',
        'usage_purposes', 'employees', 'interviews', 'interview_ai_services',
        'interview_service_features', 'interview_service_purposes'
    ] loop
        execute format('alter table public.%I enable row level security', table_name);
        execute format('revoke all on table public.%I from anon, authenticated', table_name);
        execute format('grant select, insert, update, delete on table public.%I to authenticated', table_name);
        execute format(
            'create policy %I on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))',
            'admin manages ' || table_name, table_name
        );
    end loop;
end;
$$;
