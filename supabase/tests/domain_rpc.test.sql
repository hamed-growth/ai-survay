begin;
select plan(14);

insert into auth.users (id, email)
values ('90000000-0000-0000-0000-000000000099', 'rpc-admin@example.test');
insert into public.admin_users (user_id)
values ('90000000-0000-0000-0000-000000000099');

set local role authenticated;
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000099', true);
select set_config(
    'test.employee_id',
    public.create_employee_with_interview('کارمند فرضی RPC', null, null) ->> 'id',
    true
);
select is(
    (select i.status from public.interviews i where i.employee_id = current_setting('test.employee_id')::uuid),
    'draft',
    'employee creation atomically creates a draft interview'
);

select set_config(
    'test.save_result',
    public.save_interview(
        current_setting('test.employee_id')::uuid,
        1,
        '{"full_name":"کارمند فرضی RPC ویرایش‌شده","department_id":null,"job_title_id":null}'::jsonb,
        false,
        'completed',
        jsonb_build_array(jsonb_build_object(
            'service_id', (select s.id::text from public.ai_services s where s.slug = 'chatgpt'),
            'usage_type', 'work_only',
            'future_need_status', 'needed',
            'current_feature_status', 'specific',
            'future_feature_status', 'specific',
            'current_plan_status', 'selected_plan',
            'current_plan_id', (
                select p.id::text
                from public.ai_plans p
                join public.ai_services s on s.id = p.service_id
                where s.slug = 'chatgpt' and p.name_key = 'plus'
            ),
            'current_plan_payer', 'employee',
            'company_funding_request', 'requested',
            'requested_plan_status', 'free_sufficient',
            'features', jsonb_build_array(
                jsonb_build_object(
                    'feature_id', (select f.id::text from public.ai_features f join public.ai_services s on s.id = f.service_id where s.slug = 'chatgpt' and f.name_key = 'chat'),
                    'intent', 'used'
                ),
                jsonb_build_object(
                    'feature_id', (select f.id::text from public.ai_features f join public.ai_services s on s.id = f.service_id where s.slug = 'chatgpt' and f.name_key = 'chat'),
                    'intent', 'needed'
                )
            ),
            'purposes', jsonb_build_array(
                jsonb_build_object('purpose_id', (select p.id::text from public.usage_purposes p where p.name_key = 'programming'), 'intent', 'used'),
                jsonb_build_object('purpose_id', (select p.id::text from public.usage_purposes p where p.name_key = 'programming'), 'intent', 'needed')
            )
        ))
    )::text,
    true
);
select is(
    (current_setting('test.save_result')::jsonb ->> 'version'),
    '2',
    'saving answers increments the interview version'
);
select is(
    (select e.full_name from public.employees e where e.id = current_setting('test.employee_id')::uuid),
    'کارمند فرضی RPC ویرایش‌شده',
    'saving an interview also updates its employee profile'
);
select is(
    (select s.current_plan_payer || ':' || s.company_funding_request || ':' || s.requested_plan_status
       from public.interview_ai_services s
       join public.interviews i on i.id = s.interview_id
      where i.employee_id = current_setting('test.employee_id')::uuid),
    'employee:requested:free_sufficient',
    'employee subscription payer and company funding answer remain separate from future plan request'
);
select is(
    (select s.future_need_status from public.interview_ai_services s join public.interviews i on i.id = s.interview_id where i.employee_id = current_setting('test.employee_id')::uuid),
    'needed',
    'future service need is saved independently from current use'
);
select is(
    (select count(*)::integer
       from public.interview_service_features f
       join public.interview_ai_services s on s.id = f.interview_service_id
       join public.interviews i on i.id = s.interview_id
      where i.employee_id = current_setting('test.employee_id')::uuid),
    2,
    'one feature can be persisted for current use and future need'
);
select throws_ok(
    $$ select public.save_interview(
        current_setting('test.employee_id')::uuid, 1,
        '{"full_name":"کارمند فرضی RPC","department_id":null,"job_title_id":null}'::jsonb,
        true, 'draft', '[]'::jsonb
    ) $$,
    '40001',
    'stale interview versions are rejected'
);

reset role;
create temporary table test_backup as
select jsonb_build_object(
    'schema_version', 1,
    'tables', jsonb_build_object(
        'departments', coalesce((select jsonb_agg(to_jsonb(t)) from public.departments t), '[]'::jsonb),
        'job_titles', coalesce((select jsonb_agg(to_jsonb(t)) from public.job_titles t), '[]'::jsonb),
        'ai_categories', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai_categories t), '[]'::jsonb),
        'ai_services', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai_services t), '[]'::jsonb),
        'ai_features', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai_features t), '[]'::jsonb),
        'ai_plans', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai_plans t), '[]'::jsonb),
        'usage_purposes', coalesce((select jsonb_agg(to_jsonb(t)) from public.usage_purposes t), '[]'::jsonb),
        'employees', coalesce((select jsonb_agg(to_jsonb(t)) from public.employees t), '[]'::jsonb),
        'interviews', coalesce((select jsonb_agg(to_jsonb(t)) from public.interviews t), '[]'::jsonb),
        'interview_ai_services', coalesce((select jsonb_agg(to_jsonb(t)) from public.interview_ai_services t), '[]'::jsonb),
        'interview_service_features', coalesce((select jsonb_agg(to_jsonb(t)) from public.interview_service_features t), '[]'::jsonb),
        'interview_service_purposes', coalesce((select jsonb_agg(to_jsonb(t)) from public.interview_service_purposes t), '[]'::jsonb),
        'app_settings', coalesce((select jsonb_agg(to_jsonb(t)) from public.app_settings t), '[]'::jsonb)
    )
) as payload;
grant select on test_backup to authenticated;

set local role authenticated;
select throws_ok(
    $$ select public.restore_full_backup((select payload from test_backup), false) $$,
    '22023',
    'restore requires an explicit confirmation'
);
select is(
    (select count(*)::integer from public.employees where id = current_setting('test.employee_id')::uuid),
    1,
    'restore without confirmation leaves existing employee data unchanged'
);
select throws_ok(
    $$ select public.restore_full_backup('{"schema_version":1,"tables":{}}'::jsonb, true) $$,
    '22023',
    'restore rejects an incomplete backup before replacing data'
);
select is(
    (select count(*)::integer from public.employees where id = current_setting('test.employee_id')::uuid),
    1,
    'invalid backup leaves existing employee data unchanged'
);
select is(
    (public.restore_full_backup((select payload from test_backup), true) ->> 'restored'),
    'true',
    'confirmed full backup restore succeeds'
);
select is(
    (select count(*)::integer from public.interviews where employee_id = current_setting('test.employee_id')::uuid and status = 'completed'),
    1,
    'restore preserves completed interview status'
);
select is(
    (select s.current_plan_payer || ':' || s.company_funding_request
       from public.interview_ai_services s
       join public.interviews i on i.id = s.interview_id
      where i.employee_id = current_setting('test.employee_id')::uuid),
    'employee:requested',
    'restore preserves subscription payer and company funding request'
);

select * from finish();
rollback;
