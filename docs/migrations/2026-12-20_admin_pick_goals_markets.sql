-- ===== 1. Original AI pick is stored separately from the final (published) pick =====
alter table public.analysis_reports
  add column if not exists pick_source text not null default 'ai' check (pick_source in ('ai','admin')),
  add column if not exists ai_featured_market public.market_type,
  add column if not exists ai_featured_sel text,
  add column if not exists ai_featured_selection text,
  add column if not exists ai_featured_model_prob numeric,
  add column if not exists ai_featured_market_prob numeric,
  add column if not exists ai_featured_odds numeric,
  add column if not exists ai_edge numeric,
  add column if not exists ai_snapshot_at timestamptz,
  add column if not exists pick_changed_by uuid,
  add column if not exists pick_changed_at timestamptz,
  add column if not exists pick_note text;

create or replace function public.reports_ai_snapshot() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if TG_OP = 'INSERT' then
    if NEW.ai_snapshot_at is null then
      NEW.ai_featured_market := NEW.featured_market;
      NEW.ai_featured_sel := NEW.markets->'selection'->'chosen'->>'sel';
      NEW.ai_featured_selection := NEW.featured_selection;
      NEW.ai_featured_model_prob := NEW.featured_model_prob;
      NEW.ai_featured_market_prob := NEW.featured_market_prob;
      NEW.ai_featured_odds := NEW.featured_odds;
      NEW.ai_edge := NEW.edge;
      NEW.ai_snapshot_at := now();
      NEW.pick_source := 'ai';
    end if;
  elsif OLD.ai_snapshot_at is not null then
    -- the AI's original recommendation can never be rewritten
    NEW.ai_featured_market := OLD.ai_featured_market; NEW.ai_featured_sel := OLD.ai_featured_sel;
    NEW.ai_featured_selection := OLD.ai_featured_selection; NEW.ai_featured_model_prob := OLD.ai_featured_model_prob;
    NEW.ai_featured_market_prob := OLD.ai_featured_market_prob; NEW.ai_featured_odds := OLD.ai_featured_odds;
    NEW.ai_edge := OLD.ai_edge; NEW.ai_snapshot_at := OLD.ai_snapshot_at;
  end if;
  return NEW;
end $$;
drop trigger if exists trg_reports_snapshot on public.analysis_reports;
create trigger trg_reports_snapshot before insert or update on public.analysis_reports for each row execute function public.reports_ai_snapshot();

-- backfill existing reports (their featured pick is the AI pick, nobody has overridden it yet)
update public.analysis_reports set
  ai_featured_market = featured_market, ai_featured_sel = markets->'selection'->'chosen'->>'sel',
  ai_featured_selection = featured_selection, ai_featured_model_prob = featured_model_prob,
  ai_featured_market_prob = featured_market_prob, ai_featured_odds = featured_odds, ai_edge = edge,
  ai_snapshot_at = now()
where ai_snapshot_at is null;

-- ===== 2. Guards: allow the controlled pick edit, nothing else =====
create or replace function public.reports_guard() returns trigger language plpgsql set search_path to 'public' as $$
declare
  tz text := public.setting_text('display_timezone','Africa/Nairobi');
  local_day date; n_total int; n_public int;
begin
  if coalesce(current_setting('app.allow_purge', true), '') = 'yes' and TG_OP = 'DELETE' then return OLD; end if;
  if TG_OP = 'DELETE' then
    if OLD.published_at is not null then raise exception 'Published analysis records are permanent and cannot be deleted'; end if;
    return OLD;
  end if;

  if TG_OP = 'UPDATE' and OLD.published_at is not null and OLD.published_at <= now() then
    if coalesce(current_setting('app.pick_edit', true), '') = 'yes' then
      -- controlled final-pick edit: the pick fields may change, every other field stays frozen
      if (NEW.match_id, NEW.version, NEW.model, NEW.model_version, NEW.prompt_version, NEW.predicted_outcome,
          NEW.prob_home, NEW.prob_draw, NEW.prob_away, NEW.markets, NEW.market_implied,
          NEW.confidence, NEW.risk, NEW.summary, NEW.researched_at, NEW.data_freshness, NEW.published_at,
          NEW.published_by, NEW.approved_at, NEW.approved_by)
         is distinct from
         (OLD.match_id, OLD.version, OLD.model, OLD.model_version, OLD.prompt_version, OLD.predicted_outcome,
          OLD.prob_home, OLD.prob_draw, OLD.prob_away, OLD.markets, OLD.market_implied,
          OLD.confidence, OLD.risk, OLD.summary, OLD.researched_at, OLD.data_freshness, OLD.published_at,
          OLD.published_by, OLD.approved_at, OLD.approved_by) then
        raise exception 'A published analysis cannot be altered. Only the final pick can be changed.';
      end if;
    elsif (NEW.match_id, NEW.version, NEW.model, NEW.model_version, NEW.prompt_version, NEW.predicted_outcome,
        NEW.prob_home, NEW.prob_draw, NEW.prob_away, NEW.markets, NEW.market_implied, NEW.featured_market,
        NEW.featured_selection, NEW.featured_model_prob, NEW.featured_market_prob, NEW.featured_odds, NEW.edge,
        NEW.confidence, NEW.risk, NEW.summary, NEW.researched_at, NEW.data_freshness, NEW.published_at,
        NEW.published_by, NEW.approved_at, NEW.approved_by)
       is distinct from
       (OLD.match_id, OLD.version, OLD.model, OLD.model_version, OLD.prompt_version, OLD.predicted_outcome,
        OLD.prob_home, OLD.prob_draw, OLD.prob_away, OLD.markets, OLD.market_implied, OLD.featured_market,
        OLD.featured_selection, OLD.featured_model_prob, OLD.featured_market_prob, OLD.featured_odds, OLD.edge,
        OLD.confidence, OLD.risk, OLD.summary, OLD.researched_at, OLD.data_freshness, OLD.published_at,
        OLD.published_by, OLD.approved_at, OLD.approved_by) then
      raise exception 'A published analysis cannot be altered. Request a re-analysis to create a new version.';
    end if;
  end if;

  if NEW.published_at is not null and (TG_OP = 'INSERT' or OLD.published_at is null) then
    if NEW.review_status <> 'approved' then raise exception 'Only approved analyses can be published'; end if;
    if NEW.predicted_outcome is null or NEW.confidence is null or NEW.risk is null
       or NEW.researched_at is null or NEW.model_version is null or coalesce(NEW.editorial_summary, NEW.summary) is null then
      raise exception 'Analysis is missing essential fields (outcome, confidence, risk, research time, summary) and cannot be published';
    end if;
    -- the AI's own pick must match the decision engine; an administrator's final pick is the administrator's decision
    if coalesce(NEW.pick_source, 'ai') = 'ai' and jsonb_typeof(NEW.markets->'selection') = 'object' and NEW.markets->'selection' ? 'status' then
      if NEW.markets->'selection'->>'status' in ('NO_BET','INVALID') then
        raise exception 'The decision engine returned % for this match. Choose a final pick yourself in the Analysis Desk, or re-run the analysis.', NEW.markets->'selection'->>'status';
      end if;
      if jsonb_typeof(NEW.markets->'selection'->'chosen') = 'object'
         and (NEW.markets->'selection'->'chosen'->>'market') is distinct from NEW.featured_market::text then
        raise exception 'The featured recommendation does not match the decision engine selection. Re-run the analysis.';
      end if;
    end if;
    if NEW.featured_market is null or NEW.featured_selection is null then
      raise exception 'There is no final pick for this match yet. Choose one before publishing.';
    end if;
  end if;

  if NEW.published_at is not null and NEW.visibility <> 'UNPUBLISHED' and NEW.is_current then
    select ((m.kickoff_at at time zone tz))::date into local_day from public.matches m where m.id = NEW.match_id;
    perform pg_advisory_xact_lock(hashtext('publish-day:' || local_day::text));
    select count(*), count(*) filter (where r.visibility = 'PUBLIC') into n_total, n_public
      from public.analysis_reports r join public.matches m on m.id = r.match_id
     where r.is_current and r.published_at is not null and r.visibility <> 'UNPUBLISHED'
       and r.id <> NEW.id and ((m.kickoff_at at time zone tz))::date = local_day;
    if n_total >= public.setting_int('edge_daily_limit', 12) then
      raise exception 'Daily limit reached: at most % analyses can be published for %', public.setting_int('edge_daily_limit', 12), local_day;
    end if;
    if NEW.visibility = 'PUBLIC' and n_public >= public.setting_int('open_daily_limit', 3) then
      raise exception 'Daily limit reached: at most % PUBLIC analyses for %', public.setting_int('open_daily_limit', 3), local_day;
    end if;
  end if;
  return NEW;
end $$;

create or replace function public.predictions_guard() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if coalesce(current_setting('app.allow_purge', true), '') = 'yes' then return coalesce(NEW, OLD); end if;
  if TG_OP = 'DELETE' then raise exception 'Predictions cannot be deleted'; end if;
  -- controlled final-pick edit, only while the pick is still unsettled
  if coalesce(current_setting('app.pick_edit', true), '') = 'yes' and OLD.settlement_result = 'PENDING' and NEW.settlement_result = 'PENDING' then
    return NEW;
  end if;
  if (NEW.match_id, NEW.market, NEW.odds_id, NEW.odds_at_publication, NEW.model_probability, NEW.market_probability,
      NEW.edge, NEW.confidence, NEW.risk, NEW.status, NEW.model_version, NEW.data_timestamp, NEW.published_at,
      NEW.report_id, NEW.selection)
     is distinct from
     (OLD.match_id, OLD.market, OLD.odds_id, OLD.odds_at_publication, OLD.model_probability, OLD.market_probability,
      OLD.edge, OLD.confidence, OLD.risk, OLD.status, OLD.model_version, OLD.data_timestamp, OLD.published_at,
      OLD.report_id, OLD.selection) then
    raise exception 'A published prediction cannot be edited. Only its settlement result may be recorded.';
  end if;
  return NEW;
end $$;

-- ===== 3. Publishing without odds: no odds is "neutral", not "insufficient data" =====
create or replace function public.admin_publish_report(p_report uuid, p_visibility report_visibility, p_publish_at timestamptz default null, p_plan_level text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare r record; edge_threshold numeric; st public.signal_status; lvl text;
begin
  perform public._require_admin();
  if p_visibility = 'UNPUBLISHED' then raise exception 'Choose PUBLIC or MEMBERS_ONLY'; end if;
  lvl := case when p_visibility = 'PUBLIC' then 'rada' else coalesce(nullif(p_plan_level,'rada'),'shika') end;
  if lvl not in ('rada','shika','mzito') then raise exception 'Unknown plan level'; end if;
  select * into r from public.analysis_reports where id = p_report for update;
  if not found then raise exception 'Report not found'; end if;
  if r.review_status <> 'approved' then raise exception 'Approve the report before publishing'; end if;
  if r.published_at is not null then raise exception 'Already published'; end if;

  update public.analysis_reports set is_current = false, review_status = case when published_at is null then 'superseded' else review_status end
   where match_id = r.match_id and is_current and id <> p_report;

  update public.analysis_reports
     set visibility = p_visibility, plan_level = lvl, published_at = coalesce(p_publish_at, now()), published_by = auth.uid(), is_current = true
   where id = p_report;

  if r.featured_market is not null and r.featured_model_prob is not null then
    edge_threshold := public.setting_int('value_edge_threshold', 3);
    st := case
      when r.risk = 'VERY_HIGH' then 'HIGH_RISK'
      when r.edge is null then 'NEUTRAL'
      when r.edge >= edge_threshold then 'VALUE_SIGNAL'
      when r.edge > -edge_threshold then 'NEUTRAL'
      else 'NO_EDGE' end;
    insert into public.predictions (match_id, market, odds_at_publication, model_probability, market_probability, edge,
        confidence, risk, status, model_version, data_timestamp, published_at, report_id, selection)
    values (r.match_id, r.featured_market, r.featured_odds, round(r.featured_model_prob / 100, 4), round(r.featured_market_prob / 100, 4),
        round(r.edge / 100, 4), r.confidence, r.risk, st, r.model_version, coalesce(r.researched_at, now()),
        coalesce(p_publish_at, now()), r.id, r.featured_selection)
    on conflict (report_id, market) where report_id is not null do nothing;
  end if;
end $$;

-- ===== 4. Settlement: Over/Under 1.5 =====
create or replace function public._settle_match_core(p_match uuid, p_status text, p_home integer, p_away integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare m record; p record; res public.settlement_result; n int := 0; skipped int := 0; total int; outcome text; sel text; hn text; an text;
begin
  if p_status not in ('FINISHED','POSTPONED','CANCELLED') then raise exception 'Status must be FINISHED, POSTPONED or CANCELLED'; end if;
  select mt.id, h.name hname, a.name aname into m from matches mt join teams h on h.id=mt.home_team_id join teams a on a.id=mt.away_team_id where mt.id=p_match;
  if not found then raise exception 'Match not found'; end if;
  if p_status='FINISHED' and (p_home is null or p_away is null or p_home<0 or p_away<0) then raise exception 'Final scores are required'; end if;
  update matches set status=p_status::match_status, home_score=case when p_status='FINISHED' then p_home end, away_score=case when p_status='FINISHED' then p_away end, updated_at=now() where id=p_match;
  total := coalesce(p_home,0)+coalesce(p_away,0);
  outcome := case when p_home>p_away then 'H' when p_home<p_away then 'A' else 'D' end;
  hn := lower(m.hname); an := lower(m.aname);
  for p in select * from predictions where match_id=p_match and settlement_result='PENDING' and report_id is not null loop
    sel := lower(coalesce(p.selection,'')); res := null;
    if p_status<>'FINISHED' then res := 'VOID';
    elsif p.market='MATCH_WINNER' then
      if sel='draw' then res := case when outcome='D' then 'WON' else 'LOST' end;
      elsif sel like hn||'%' then res := case when outcome='H' then 'WON' else 'LOST' end;
      elsif sel like an||'%' then res := case when outcome='A' then 'WON' else 'LOST' end; end if;
    elsif p.market='DOUBLE_CHANCE' then
      if sel = hn||' or draw' then res := case when outcome in ('H','D') then 'WON' else 'LOST' end;
      elsif sel = an||' or draw' then res := case when outcome in ('A','D') then 'WON' else 'LOST' end;
      elsif sel = hn||' or '||an then res := case when outcome in ('H','A') then 'WON' else 'LOST' end; end if;
    elsif p.market='OVER_UNDER_2_5' then
      if sel like 'over%' then res := case when total>=3 then 'WON' else 'LOST' end;
      elsif sel like 'under%' then res := case when total<=2 then 'WON' else 'LOST' end; end if;
    elsif p.market='OVER_UNDER_1_5' then
      if sel like 'over%' then res := case when total>=2 then 'WON' else 'LOST' end;
      elsif sel like 'under%' then res := case when total<=1 then 'WON' else 'LOST' end; end if;
    elsif p.market='BTTS' then
      if sel like 'yes%' or sel like 'both%' then res := case when p_home>0 and p_away>0 then 'WON' else 'LOST' end;
      elsif sel like 'no%' or sel like 'not both%' then res := case when p_home>0 and p_away>0 then 'LOST' else 'WON' end; end if;
    end if;
    if res is null then skipped := skipped+1;
    else update predictions set settlement_result=res, settled_at=now() where id=p.id; n := n+1; end if;
  end loop;
  insert into audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'match_settled', 'match', p_match, jsonb_build_object('status',p_status,'home',p_home,'away',p_away,'settled',n,'unsupported',skipped));
  return jsonb_build_object('settled', n, 'unsupported', skipped);
end $$;

create or replace function public._live_settle(p_match uuid)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare m record; p record; res public.settlement_result; n int := 0; total int; both_scored boolean; sel text;
begin
  select id, status, home_score, away_score into m from matches where id = p_match;
  if not found or m.status <> 'LIVE' or m.home_score is null or m.away_score is null then return 0; end if;
  total := m.home_score + m.away_score; both_scored := m.home_score > 0 and m.away_score > 0;
  for p in select * from predictions where match_id = p_match and settlement_result = 'PENDING' and report_id is not null loop
    sel := lower(coalesce(p.selection, '')); res := null;
    if p.market = 'OVER_UNDER_2_5' and total >= 3 then
      if sel like 'over%' then res := 'WON'; elsif sel like 'under%' then res := 'LOST'; end if;
    elsif p.market = 'OVER_UNDER_1_5' and total >= 2 then
      if sel like 'over%' then res := 'WON'; elsif sel like 'under%' then res := 'LOST'; end if;
    elsif p.market = 'BTTS' and both_scored then
      if sel like 'yes%' or sel like 'both%' then res := 'WON';
      elsif sel like 'no%' or sel like 'not both%' then res := 'LOST'; end if;
    end if;
    if res is not null then
      update predictions set settlement_result = res, settled_at = now() where id = p.id; n := n + 1;
      insert into audit_logs(actor_id, action, entity_type, entity_id, metadata)
      values (null, 'live_settled', 'prediction', p.id, jsonb_build_object('match', p_match, 'result', res, 'home', m.home_score, 'away', m.away_score, 'market', p.market));
    end if;
  end loop;
  return n;
end $$;

-- ===== 5. Odds entry: optional Over/Under 1.5 prices =====
drop function if exists public.admin_set_odds(uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric);
create or replace function public.admin_set_odds(p_match uuid, p_bookmaker text, p_home numeric default null, p_draw numeric default null, p_away numeric default null,
  p_over numeric default null, p_under numeric default null, p_yes numeric default null, p_no numeric default null,
  p_dc_1x numeric default null, p_dc_x2 numeric default null, p_dc_12 numeric default null,
  p_over15 numeric default null, p_under15 numeric default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._require_admin();
  if coalesce(trim(p_bookmaker),'')='' then raise exception 'Bookmaker name is required'; end if;
  if p_home is not null or p_draw is not null or p_away is not null then
    if p_home is null or p_draw is null or p_away is null or least(p_home,p_draw,p_away) <= 1 then raise exception 'Enter all three 1X2 odds (each above 1.00)'; end if;
    insert into public.odds(match_id,market,bookmaker,home_odds,draw_odds,away_odds,overround,is_demo) values (p_match,'MATCH_WINNER',trim(p_bookmaker),p_home,p_draw,p_away,round(((1/p_home + 1/p_draw + 1/p_away) - 1) * 100, 2),false);
  end if;
  if p_over is not null or p_under is not null then
    if p_over is null or p_under is null or least(p_over,p_under) <= 1 then raise exception 'Enter both Over and Under 2.5 odds (each above 1.00)'; end if;
    insert into public.odds(match_id,market,bookmaker,over_odds,under_odds,overround,is_demo) values (p_match,'OVER_UNDER_2_5',trim(p_bookmaker),p_over,p_under,round(((1/p_over+1/p_under)-1)*100,2),false);
  end if;
  if p_over15 is not null or p_under15 is not null then
    if p_over15 is null or p_under15 is null or least(p_over15,p_under15) <= 1 then raise exception 'Enter both Over and Under 1.5 odds (each above 1.00)'; end if;
    insert into public.odds(match_id,market,bookmaker,over_odds,under_odds,overround,is_demo) values (p_match,'OVER_UNDER_1_5',trim(p_bookmaker),p_over15,p_under15,round(((1/p_over15+1/p_under15)-1)*100,2),false);
  end if;
  if p_yes is not null or p_no is not null then
    if p_yes is null or p_no is null or least(p_yes,p_no) <= 1 then raise exception 'Enter both GG (BTTS yes) and NG (BTTS no) odds (each above 1.00)'; end if;
    insert into public.odds(match_id,market,bookmaker,yes_odds,no_odds,overround,is_demo) values (p_match,'BTTS',trim(p_bookmaker),p_yes,p_no,round(((1/p_yes+1/p_no)-1)*100,2),false);
  end if;
  if p_dc_1x is not null or p_dc_x2 is not null or p_dc_12 is not null then
    if p_dc_1x is null or p_dc_x2 is null or p_dc_12 is null or least(p_dc_1x,p_dc_x2,p_dc_12) <= 1 then raise exception 'Enter all three Double chance odds (1X, X2, 12), each above 1.00'; end if;
    insert into public.odds(match_id,market,bookmaker,dc_1x,dc_x2,dc_12,overround,is_demo) values (p_match,'DOUBLE_CHANCE',trim(p_bookmaker),p_dc_1x,p_dc_x2,p_dc_12,round(((1/p_dc_1x+1/p_dc_x2+1/p_dc_12)/2-1)*100,2),false);
  end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values (auth.uid(),'odds_entered','match',p_match,jsonb_build_object('bookmaker',p_bookmaker));
end $$;
grant execute on function public.admin_set_odds(uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric) to authenticated;

-- ===== 6. The AI may evaluate Over/Under 1.5 but does not pick it on its own by default =====
update public.app_settings set value = '["DRAW_NO_BET","OVER_UNDER_1_5"]'::jsonb where key = 'decision_exclude_markets';
revoke execute on function public.admin_set_odds(uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric) from public, anon;
