begin;

create schema if not exists exam_stats;
revoke all on schema exam_stats from public, anon, authenticated;


create table if not exists exam_stats.production_attempts (
  id uuid primary key,
  exam text not null check (exam in ('Speed', 'Link')),
  score integer not null check (score between 0 and 100),
  outcomes smallint[] not null,
  submitted_at timestamptz not null default now()
);

alter table exam_stats.production_attempts enable row level security;

-- Outcomes: 0 = unanswered, 1 = incorrect, 2 = correct.
create or replace function public.record_production_exam_attempt(
  attempt_id uuid, exam_name text, question_outcomes smallint[]
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  weights integer[];
  earned integer;
begin
  weights := case exam_name
    when 'Speed' then pg_catalog.array_fill(2, array[50])
    when 'Link' then array[2,3,4,5,4,5,5,4,3,6,4,6,5,5,7,7,7,5,5,8]
  end;

  if attempt_id is null or weights is null or question_outcomes is null
      or pg_catalog.array_ndims(question_outcomes) is distinct from 1
      or pg_catalog.cardinality(question_outcomes) <> pg_catalog.cardinality(weights)
      or exists (
        select 1 from pg_catalog.unnest(question_outcomes) as value
        where value is null or value not between 0 and 2
      ) then
    raise exception 'Invalid exam submission' using errcode = '22023';
  end if;

  select coalesce(sum(weights[position::integer]), 0) into earned
  from pg_catalog.unnest(question_outcomes) with ordinality as question(value, position)
  where value = 2;

  insert into exam_stats.production_attempts (id, exam, score, outcomes)
  values (attempt_id, exam_name, earned, question_outcomes)
  on conflict (id) do nothing;
end;
$$;

create or replace function public.read_production_exam_stats(exam_name text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from exam_stats.admins where user_id = auth.uid()
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return (
    with submissions as (
      select score, outcomes from exam_stats.production_attempts where exam = exam_name
    ), questions as (
      select position as number, count(*) filter (where value = 2) as correct,
        count(*) filter (where value = 0) as unanswered
      from submissions
      cross join lateral pg_catalog.unnest(outcomes) with ordinality as question(value, position)
      group by position
    )
    select pg_catalog.jsonb_build_object(
      'count', (select count(*) from submissions),
      'average', (select round(avg(score), 1) from submissions),
      'questions', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(questions) order by number), '[]'::jsonb) from questions)
    )
  );
end;
$$;

revoke all on function public.record_production_exam_attempt(uuid, text, smallint[]) from public, anon, authenticated;
revoke all on function public.read_production_exam_stats(text) from public, anon, authenticated;
grant execute on function public.record_production_exam_attempt(uuid, text, smallint[]) to anon, authenticated;
grant execute on function public.read_production_exam_stats(text) to authenticated;

commit;
