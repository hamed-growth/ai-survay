begin;
select plan(4);

insert into public.ai_categories (id, slug, name_fa)
values ('90000000-0000-0000-0000-000000000001', 'domain-test', 'آزمون محدودیت');
insert into public.ai_services (id, slug, category_id, name_fa, name_en, name_key)
values
    ('90000000-0000-0000-0000-000000000002', 'domain-test-a', '90000000-0000-0000-0000-000000000001', 'سرویس آزمایشی الف', 'Test A', 'domain-test-a'),
    ('90000000-0000-0000-0000-000000000003', 'domain-test-b', '90000000-0000-0000-0000-000000000001', 'سرویس آزمایشی ب', 'Test B', 'domain-test-b');
insert into public.ai_plans (id, service_id, name_fa, name_key, plan_type)
values ('90000000-0000-0000-0000-000000000004', '90000000-0000-0000-0000-000000000003', 'اشتراک ب', 'domain-plan-b', 'paid');
insert into public.ai_features (id, service_id, name_fa, name_key)
values
    ('90000000-0000-0000-0000-000000000005', '90000000-0000-0000-0000-000000000002', 'قابلیت الف', 'domain-feature-a'),
    ('90000000-0000-0000-0000-000000000006', '90000000-0000-0000-0000-000000000003', 'قابلیت ب', 'domain-feature-b');
insert into public.employees (id, full_name)
values
    ('90000000-0000-0000-0000-000000000007', 'کارمند فرضی آزمون'),
    ('90000000-0000-0000-0000-000000000010', 'کارمند فرضی دوم');
insert into public.interviews (id, employee_id)
values
    ('90000000-0000-0000-0000-000000000008', '90000000-0000-0000-0000-000000000007'),
    ('90000000-0000-0000-0000-000000000011', '90000000-0000-0000-0000-000000000010');
insert into public.interview_ai_services (id, interview_id, service_id)
values
    ('90000000-0000-0000-0000-000000000009', '90000000-0000-0000-0000-000000000008', '90000000-0000-0000-0000-000000000002');

select throws_ok(
    $$ insert into public.interviews (employee_id) values ('90000000-0000-0000-0000-000000000007') $$,
    '23505', null, 'an employee can have at most one interview'
);
select throws_ok(
    $$ insert into public.interview_ai_services (interview_id, service_id, requested_plan_id)
       values ('90000000-0000-0000-0000-000000000011', '90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000004') $$,
    '23503', null, 'a requested plan must belong to its selected service'
);
select throws_ok(
    $$ insert into public.interview_service_features (interview_service_id, service_id, feature_id, intent)
       values ('90000000-0000-0000-0000-000000000009', '90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000006', 'used') $$,
    '23503', null, 'a feature must belong to its selected service'
);
insert into public.interview_service_features (interview_service_id, service_id, feature_id, intent)
values
    ('90000000-0000-0000-0000-000000000009', '90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000005', 'used'),
    ('90000000-0000-0000-0000-000000000009', '90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000005', 'needed');
select is(
    (select count(*)::int from public.interview_service_features where interview_service_id = '90000000-0000-0000-0000-000000000009' and feature_id = '90000000-0000-0000-0000-000000000005'),
    2,
    'one feature can be recorded for current use and future need'
);

select * from finish();
rollback;
