begin;
select plan(4);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.admin_users'::regclass),
  'RLS is enabled on admin_users'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.app_settings'::regclass),
  'RLS is enabled on app_settings'
);

set local role anon;
select throws_ok(
  $$ select count(*) from public.app_settings $$,
  '42501',
  'anon has no table grant for settings'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*)::int from public.app_settings), 0, 'authenticated non-admin cannot read settings');

reset role;
select * from finish();
rollback;
