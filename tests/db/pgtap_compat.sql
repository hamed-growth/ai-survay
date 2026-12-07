-- Minimal temporary TAP-compatible assertions for local PostgreSQL installations without pgTAP.
-- Run only in a disposable test database and in the same psql session as the test files.
create temporary table tap_meta (expected integer not null);
insert into tap_meta values (0);
create temporary table tap_results (passed boolean not null, description text not null);
grant all on tap_meta, tap_results to anon, authenticated;

create function public.plan(p_expected integer) returns text
language plpgsql set search_path = pg_temp, pg_catalog
as $$
begin
    update tap_meta set expected = p_expected;
    return '1..' || p_expected;
end;
$$;

create function public.ok(p_ok boolean, p_description text) returns text
language plpgsql set search_path = pg_temp, pg_catalog
as $$
begin
    insert into tap_results values (p_ok is true, p_description);
    if p_ok is not true then raise exception 'SQL assertion failed: %', p_description; end if;
    return 'ok - ' || p_description;
end;
$$;

create function public.is(p_actual anyelement, p_expected anyelement, p_description text) returns text
language plpgsql set search_path = pg_temp, pg_catalog
as $$
begin
    insert into tap_results values (p_actual is not distinct from p_expected, p_description);
    if p_actual is distinct from p_expected then
        raise exception 'SQL assertion failed: % (actual %, expected %)', p_description, p_actual, p_expected;
    end if;
    return 'ok - ' || p_description;
end;
$$;

create function public.throws_ok(
    p_statement text, p_sqlstate text, p_message text, p_description text
) returns text
language plpgsql set search_path = pg_temp, pg_catalog
as $$
declare
    actual_state text;
    actual_message text;
begin
    begin
        execute p_statement;
    exception when others then
        get stacked diagnostics actual_state = returned_sqlstate, actual_message = message_text;
        if actual_state = p_sqlstate and (p_message is null or actual_message = p_message) then
            insert into tap_results values (true, p_description);
            return 'ok - ' || p_description;
        end if;
        raise exception 'SQL assertion failed: % (SQLSTATE %, expected %)',
            p_description, actual_state, p_sqlstate;
    end;
    raise exception 'SQL assertion failed: expected SQLSTATE % for %', p_sqlstate, p_description;
end;
$$;

create function public.throws_ok(p_statement text, p_sqlstate text, p_description text) returns text
language sql set search_path = pg_catalog, public
as $$ select public.throws_ok(p_statement, p_sqlstate, null::text, p_description) $$;

create function public.finish() returns table(result text)
language plpgsql set search_path = pg_temp, pg_catalog
as $$
declare
    expected_count integer;
    actual_count integer;
    failed_count integer;
begin
    select expected into expected_count from tap_meta;
    select count(*), count(*) filter (where not passed)
      into actual_count, failed_count
      from tap_results;
    if actual_count <> expected_count or failed_count <> 0 then
        raise exception 'SQL tests failed: expected %, ran %, failures %',
            expected_count, actual_count, failed_count;
    end if;
    return query select format('ok - %s of %s SQL assertions passed', actual_count, expected_count);
end;
$$;
