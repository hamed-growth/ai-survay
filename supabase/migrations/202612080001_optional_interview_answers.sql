-- Optional survey responses; preserves existing answers, RLS and relational constraints.
begin;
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


    for response in
        select s.*
        from public.interview_ai_services s
        where s.interview_id = new.id
    loop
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
            if selected_plan_type not in ('paid', 'organization', 'education') and response.current_plan_payer is not null then
                raise exception 'Payer is only collected for paid current plans' using errcode = '23514';
            end if;
            if selected_plan_type not in ('paid', 'organization', 'education') and response.company_funding_request is not null then
                raise exception 'Funding request is only collected for paid current plans' using errcode = '23514';
            end if;
        elsif response.current_plan_payer is not null or response.company_funding_request is not null then
            raise exception 'Payer answer requires a selected current plan' using errcode = '23514';
        end if;

        select s.features_applicable into features_enabled
        from public.ai_services s where s.id = response.service_id;
        if not features_enabled and (
            response.current_feature_status not in ('not_applicable')
            or response.future_feature_status not in ('not_applicable')
        ) then
            raise exception 'This service does not collect feature answers' using errcode = '23514';
        end if;
        if features_enabled and response.usage_type = 'not_using'
           and response.current_feature_status not in ('not_applicable') then
            raise exception 'Unused services cannot have current feature answers' using errcode = '23514';
        end if;
        if features_enabled and response.future_need_status <> 'needed'
           and response.future_feature_status not in ('not_applicable') then
            raise exception 'A service without a future need cannot have future feature answers' using errcode = '23514';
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


commit;
