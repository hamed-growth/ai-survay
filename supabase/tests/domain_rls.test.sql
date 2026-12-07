begin;
select plan(8);

select ok(
    (select bool_and(relrowsecurity)
       from pg_class
      where oid = any(array[
        'public.admin_users'::regclass, 'public.app_settings'::regclass,
        'public.departments'::regclass, 'public.job_titles'::regclass,
        'public.ai_categories'::regclass, 'public.ai_services'::regclass,
        'public.ai_features'::regclass, 'public.ai_plans'::regclass,
        'public.usage_purposes'::regclass, 'public.employees'::regclass,
        'public.interviews'::regclass, 'public.interview_ai_services'::regclass,
        'public.interview_service_features'::regclass,
        'public.interview_service_purposes'::regclass
      ])),
    'RLS is enabled on every application table'
);
select ok(
    (select bool_and(not has_table_privilege('anon', oid, 'select'))
       from pg_class
      where oid = any(array[
        'public.admin_users'::regclass, 'public.app_settings'::regclass,
        'public.departments'::regclass, 'public.job_titles'::regclass,
        'public.ai_categories'::regclass, 'public.ai_services'::regclass,
        'public.ai_features'::regclass, 'public.ai_plans'::regclass,
        'public.usage_purposes'::regclass, 'public.employees'::regclass,
        'public.interviews'::regclass, 'public.interview_ai_services'::regclass,
        'public.interview_service_features'::regclass,
        'public.interview_service_purposes'::regclass
      ])),
    'anonymous role has no application table read access'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000099', true);
select is(
    (select sum(row_count)::int from (
        select count(*) as row_count from public.admin_users union all
        select count(*) from public.app_settings union all
        select count(*) from public.departments union all
        select count(*) from public.job_titles union all
        select count(*) from public.ai_categories union all
        select count(*) from public.ai_services union all
        select count(*) from public.ai_features union all
        select count(*) from public.ai_plans union all
        select count(*) from public.usage_purposes union all
        select count(*) from public.employees union all
        select count(*) from public.interviews union all
        select count(*) from public.interview_ai_services union all
        select count(*) from public.interview_service_features union all
        select count(*) from public.interview_service_purposes
    ) as visible_rows),
    0,
    'authenticated non-admin cannot read application rows'
);
reset role;

select ok(has_function_privilege('authenticated', 'private.is_admin()', 'EXECUTE'), 'authenticated can evaluate admin allowlist policy');
select ok(not has_function_privilege('anon', 'private.is_admin()', 'EXECUTE'), 'anonymous role cannot execute admin allowlist check');
select ok(has_function_privilege('authenticated', 'public.save_interview(uuid, integer, jsonb, boolean, text, jsonb)', 'EXECUTE'), 'authenticated can call the guarded save RPC');
select ok(has_function_privilege('authenticated', 'public.create_employee_with_interview(text, uuid, uuid)', 'EXECUTE'), 'authenticated can call the guarded atomic employee creation RPC');
select ok(not has_function_privilege('anon', 'public.restore_full_backup(jsonb, boolean)', 'EXECUTE'), 'anonymous role cannot call restore RPC');

select * from finish();
rollback;
