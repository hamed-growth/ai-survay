create schema if not exists private;

create table if not exists public.admin_users (
    user_id uuid primary key references auth.users (id) on delete cascade,
    singleton boolean not null default true unique check (singleton),
    created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
    key text primary key,
    value jsonb not null,
    updated_by uuid references public.admin_users (user_id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.admin_users a
        where a.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.app_settings enable row level security;

revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to authenticated;
drop policy if exists "admin can read own allowlist row" on public.admin_users;
create policy "admin can read own allowlist row"
    on public.admin_users for select to authenticated
    using ((select auth.uid()) = user_id);

revoke all on table public.app_settings from anon, authenticated;
grant select, insert, update, delete on table public.app_settings to authenticated;
drop policy if exists "only allowed admin manages global settings" on public.app_settings;
create policy "only allowed admin manages global settings"
    on public.app_settings for all to authenticated
    using ((select private.is_admin()))
    with check ((select private.is_admin()));

insert into public.app_settings (key, value)
values ('application', '{"application_name":"همیار هوش","organization_name":"","description":"","schema_version":1}'::jsonb)
on conflict (key) do nothing;

create or replace function public.touch_updated_at()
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

drop trigger if exists app_settings_touch_updated_at on public.app_settings;
create trigger app_settings_touch_updated_at
    before update on public.app_settings
    for each row execute function public.touch_updated_at();
