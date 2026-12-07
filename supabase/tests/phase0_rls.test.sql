begin;
select plan(6);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.admin_users'::regclass),
  'RLS is enabled on admin_users'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.app_settings'::regclass),
  'RLS is enabled on app_settings'
);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'admin@example.test'),
  ('00000000-0000-0000-0000-000000000002', 'second-admin@example.test');
insert into public.admin_users (user_id) values ('00000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok(
  $$ select count(*) from public.app_settings $$,
  '42501',
  'anon has no table grant for settings'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000099', true);
select is((select count(*)::int from public.app_settings), 0, 'authenticated non-admin cannot read settings');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*)::int from public.app_settings), 1, 'allowlisted admin can read global settings');

reset role;
select throws_ok(
  $$ insert into public.admin_users (user_id) values ('00000000-0000-0000-0000-000000000002') $$,
  '23505', 'only one manager can be allowlisted'
);
select * from finish();
rollback;
