-- 코스터 공방 오늘의 코스 순위. 단어 게임과 같은 Supabase 프로젝트라서 이름은 모두 coaster_ 로 시작한다.
-- 표는 함수로만 읽고 쓴다(RLS 켜고 정책 없음). device 는 덮어쓰기 열쇠라서 밖으로 내보내지 않는다.

-- 한국 시간 날짜 번호 (src/core/daily.ts dayNumber 와 같은 식)
create function coaster_day() returns int language sql stable as $$
  select floor((extract(epoch from now()) + 32400) / 86400)::int
$$;

create table coaster_daily (
  day int not null,
  device uuid not null,
  nickname text not null,
  score int not null,
  updated_at timestamptz not null default now(),
  primary key (day, device)
);
alter table coaster_daily enable row level security;
create index coaster_daily_rank on coaster_daily (day, score desc, updated_at);

-- 그날 최고 점수만 남긴다. 닉네임은 늘 최신으로. 자정 넘겨 끝난 판을 위해 어제까지 받는다
create function coaster_submit(p_day int, p_device uuid, p_nickname text, p_score int) returns void
language plpgsql security definer set search_path = public as $$
declare n text := btrim(p_nickname);
begin
  if n is null or char_length(n) < 1 or char_length(n) > 12 then raise exception 'nickname_invalid'; end if;
  if p_score is null or p_score < 0 or p_score > 3000 then raise exception 'score_invalid'; end if;
  if p_day is null or p_day not between coaster_day() - 1 and coaster_day() then raise exception 'wrong_day'; end if;
  insert into coaster_daily (day, device, nickname, score) values (p_day, p_device, n, p_score)
  on conflict (day, device) do update set
    nickname = excluded.nickname,
    score = greatest(coaster_daily.score, excluded.score),
    updated_at = case when excluded.score > coaster_daily.score then now() else coaster_daily.updated_at end;
end $$;

-- 상위 10 과 내 순위. 같은 점수면 먼저 낸 사람이 위
create function coaster_board(p_day int, p_device uuid) returns json
language sql stable security definer set search_path = public as $$
  with ranked as (
    select device, nickname, score, row_number() over (order by score desc, updated_at) as rank
    from coaster_daily where day = p_day
  )
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('nickname', nickname, 'score', score) order by rank) from ranked where rank <= 10), '[]'::json),
    'me', (select json_build_object('rank', rank, 'score', score) from ranked where device = p_device),
    'count', (select count(*) from ranked)
  )
$$;

revoke all on function coaster_submit(int, uuid, text, int), coaster_board(int, uuid) from public;
grant execute on function coaster_submit(int, uuid, text, int), coaster_board(int, uuid) to anon, authenticated;
