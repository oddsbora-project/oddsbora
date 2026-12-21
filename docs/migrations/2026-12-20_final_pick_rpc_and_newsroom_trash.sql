-- OddsBora, 2026-12-20: final-pick RPC and Newsroom Trash.
-- Already applied to production (project qzznjlsamqoizdjybdqs) through Supabase migrations
-- "admin_set_final_pick_rpc" and "newsroom_trash_soft_delete". Kept here as a record.
-- Run docs/migrations/2026-12-20_admin_pick_goals_markets.sql first (it adds the columns these functions use).

alter table public.news_articles
  add column if not exists trashed_at timestamptz,
  add column if not exists trashed_from text,
  add column if not exists trashed_by uuid;
alter table public.news_articles drop constraint if exists news_articles_status_check;
alter table public.news_articles add constraint news_articles_status_check check (status = any (array['DRAFT','MEDIA_PROCESSING','RESEARCH_QUEUED','RESEARCHING','GENERATING','VALIDATING','REVIEW_REQUIRED','APPROVED','SCHEDULED','PUBLISHED','FAILED','ARCHIVED','TRASHED']));
create index if not exists news_articles_trashed_idx on public.news_articles (trashed_at) where status = 'TRASHED';

CREATE OR REPLACE FUNCTION public._pick_label(p_market market_type, p_sel text, p_home text, p_away text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case p_market
    when 'MATCH_WINNER' then case p_sel when 'home' then p_home||' to win' when 'away' then p_away||' to win' when 'draw' then 'Draw' end
    when 'DOUBLE_CHANCE' then case p_sel when 'x1' then p_home||' or draw' when 'x2' then p_away||' or draw' when '12' then p_home||' or '||p_away end
    when 'BTTS' then case p_sel when 'yes' then 'Both teams to score' when 'no' then 'Not both teams to score' end
    when 'OVER_UNDER_2_5' then case p_sel when 'over' then 'Over 2.5 goals' when 'under' then 'Under 2.5 goals' end
    when 'OVER_UNDER_1_5' then case p_sel when 'over' then 'Over 1.5 goals' when 'under' then 'Under 1.5 goals' end
  end
$function$;

CREATE OR REPLACE FUNCTION public.admin_news_purge(p_article uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.news_articles;
begin
  perform public._require_admin();
  select * into a from public.news_articles where id = p_article for update;
  if not found then raise exception 'Article not found'; end if;
  if a.status <> 'TRASHED' then raise exception 'Move the story to the Trash first. Only trashed stories can be deleted forever.'; end if;
  -- media rows are detached (ON DELETE SET NULL) and stay in the media library, so images shared with other stories are never touched
  delete from public.news_articles where id = p_article;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'news_purged', 'news_article', p_article, jsonb_build_object('headline', a.headline, 'slug', a.slug, 'was', a.trashed_from));
end $function$;

CREATE OR REPLACE FUNCTION public.admin_news_set_status(p_article uuid, p_action text, p_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_note text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare err text; a public.news_articles;
begin
  perform public._require_admin();
  select * into a from public.news_articles where id=p_article for update; if not found then raise exception 'Article not found'; end if;
  if a.status = 'TRASHED' then raise exception 'This story is in the Trash. Restore it from the Trash first.'; end if;
  if p_action='publish' then perform public._news_publish(p_article, auth.uid());
  elsif p_action='schedule' then
    if p_at is null or p_at <= now() + interval '1 minute' then raise exception 'Pick a future time'; end if;
    err := public._news_publishable(p_article); if err is not null then raise exception '%', err; end if;
    update public.news_articles set status='SCHEDULED', scheduled_at=p_at, updated_at=now() where id=p_article;
  elsif p_action='unpublish' then update public.news_articles set status='DRAFT', updated_at=now() where id=p_article;
  elsif p_action='archive' then update public.news_articles set status='ARCHIVED', is_featured=false, updated_at=now() where id=p_article;
  elsif p_action='restore' then update public.news_articles set status='DRAFT', updated_at=now() where id=p_article;
  elsif p_action='approve' then
    err := public._news_publishable(p_article); if err is not null then raise exception '%', err; end if;
    update public.news_articles set status='APPROVED', updated_at=now() where id=p_article;
  elsif p_action='reject' then
    update public.news_articles set status='ARCHIVED', updated_at=now() where id=p_article;
    update public.news_article_admin set rejected_note=left(p_note,300) where article_id=p_article;
  else raise exception 'Unknown action'; end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values (auth.uid(),'news_'||p_action,'news_article',p_article,jsonb_build_object('note',p_note,'at',p_at));
  return (select status from public.news_articles where id=p_article);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_news_trash(p_article uuid, p_note text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.news_articles;
begin
  perform public._require_admin();
  select * into a from public.news_articles where id = p_article for update;
  if not found then raise exception 'Article not found'; end if;
  if a.status = 'TRASHED' then return 'TRASHED'; end if;
  if a.status in ('MEDIA_PROCESSING','RESEARCH_QUEUED','RESEARCHING','GENERATING','VALIDATING') then
    raise exception 'The AI is still working on this story. Wait for it to finish, then move it to the Trash.';
  end if;
  update public.news_articles set trashed_from = a.status, trashed_at = now(), trashed_by = auth.uid(), status = 'TRASHED',
    is_featured = false, is_trending = false, updated_at = now() where id = p_article;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'news_trashed', 'news_article', p_article, jsonb_build_object('headline', a.headline, 'was', a.status, 'note', left(p_note, 300)));
  return 'TRASHED';
end $function$;

CREATE OR REPLACE FUNCTION public.admin_news_untrash(p_article uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.news_articles; back text;
begin
  perform public._require_admin();
  select * into a from public.news_articles where id = p_article for update;
  if not found then raise exception 'Article not found'; end if;
  if a.status <> 'TRASHED' then raise exception 'This story is not in the Trash'; end if;
  back := coalesce(a.trashed_from, 'DRAFT');
  if back not in ('DRAFT','REVIEW_REQUIRED','APPROVED','SCHEDULED','PUBLISHED','FAILED','ARCHIVED') then back := 'DRAFT'; end if;
  if back = 'SCHEDULED' and (a.scheduled_at is null or a.scheduled_at <= now() + interval '1 minute') then back := 'DRAFT'; end if;
  update public.news_articles set status = back, trashed_at = null, trashed_from = null, trashed_by = null, updated_at = now() where id = p_article;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'news_untrashed', 'news_article', p_article, jsonb_build_object('headline', a.headline, 'restored_to', back));
  return back;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_final_pick(p_report uuid, p_market market_type DEFAULT NULL::market_type, p_sel text DEFAULT NULL::text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r record; mt record; hn text; an text; mk public.market_type; sl text; lbl text;
  prob numeric; od numeric; imp numeric; ed numeric; st public.signal_status; thr numeric;
  pr record; restoring boolean := (p_market is null); newsrc text; note text := left(nullif(trim(coalesce(p_note,'')), ''), 300);
begin
  perform public._require_admin();
  select * into r from public.analysis_reports where id = p_report for update;
  if not found then raise exception 'Report not found'; end if;
  if r.review_status in ('rejected','superseded') then raise exception 'This analysis is %, so its pick cannot be changed', r.review_status; end if;
  select m.kickoff_at, m.status, m.desk_state, h.name hname, a.name aname into mt
    from public.matches m join public.teams h on h.id = m.home_team_id join public.teams a on a.id = m.away_team_id where m.id = r.match_id;
  hn := mt.hname; an := mt.aname;

  if restoring then
    mk := r.ai_featured_market; sl := r.ai_featured_sel;
    if mk is null or sl is null then raise exception 'The AI did not make a pick for this match, so there is nothing to restore'; end if;
    lbl := r.ai_featured_selection; prob := r.ai_featured_model_prob; imp := r.ai_featured_market_prob; od := r.ai_featured_odds; ed := r.ai_edge;
  else
    mk := p_market; sl := p_sel;
    if mk not in ('MATCH_WINNER','DOUBLE_CHANCE','BTTS','OVER_UNDER_1_5','OVER_UNDER_2_5') then
      raise exception '% cannot be settled by the results engine, so it cannot be a final pick', mk;
    end if;
    lbl := public._pick_label(mk, sl, hn, an);
    if lbl is null then raise exception 'That outcome does not belong to the % market', mk; end if;
    prob := nullif(r.markets->'probabilities'->(mk::text)->>sl, '')::numeric;
    if prob is null then raise exception 'This analysis has no probability for % / %. Re-run the analysis to include that market.', mk, sl; end if;
    od := nullif(r.markets->'odds'->(mk::text)->>sl, '')::numeric;
    imp := nullif(r.market_implied->(mk::text)->>sl, '')::numeric;
    ed := case when imp is not null then round(prob - imp, 1) end;
  end if;

  newsrc := case when mk is not distinct from r.ai_featured_market and sl is not distinct from r.ai_featured_sel then 'ai' else 'admin' end;

  if r.published_at is not null then
    if mt.desk_state = 'trashed' then raise exception 'Restore this match from the trash first'; end if;
    if mt.status <> 'SCHEDULED' or mt.kickoff_at <= now() then
      raise exception 'This match has started, so its published pick is locked in the track record';
    end if;
    select * into pr from public.predictions where report_id = p_report order by created_at limit 1 for update;
    if found and pr.settlement_result <> 'PENDING' then raise exception 'This pick is already settled and cannot be changed'; end if;
  end if;

  perform set_config('app.pick_edit', 'yes', true);
  begin
    update public.analysis_reports set
      featured_market = mk, featured_selection = lbl, featured_model_prob = prob, featured_market_prob = imp, featured_odds = od, edge = ed,
      pick_source = newsrc, pick_changed_by = auth.uid(), pick_changed_at = now(), pick_note = note
    where id = p_report;

    if r.published_at is not null then
      thr := public.setting_int('value_edge_threshold', 3);
      st := case when r.risk = 'VERY_HIGH' then 'HIGH_RISK' when ed is null then 'NEUTRAL'
                 when ed >= thr then 'VALUE_SIGNAL' when ed > -thr then 'NEUTRAL' else 'NO_EDGE' end;
      if pr.id is not null then
        update public.predictions set market = mk, selection = lbl, odds_at_publication = od,
          model_probability = round(prob / 100, 4), market_probability = round(imp / 100, 4), edge = round(ed / 100, 4), status = st
        where id = pr.id;
        insert into public.prediction_corrections(prediction_id, corrected_by, reason, previous_values, new_values)
        values (pr.id, auth.uid(), coalesce(note, 'Administrator changed the final pick'),
          jsonb_build_object('market', pr.market, 'selection', pr.selection, 'odds', pr.odds_at_publication, 'model_probability', pr.model_probability),
          jsonb_build_object('market', mk, 'selection', lbl, 'odds', od, 'model_probability', round(prob / 100, 4)));
      else
        insert into public.predictions (match_id, market, odds_at_publication, model_probability, market_probability, edge, confidence, risk, status,
          model_version, data_timestamp, published_at, report_id, selection)
        values (r.match_id, mk, od, round(prob / 100, 4), round(imp / 100, 4), round(ed / 100, 4), r.confidence, r.risk, st,
          r.model_version, coalesce(r.researched_at, now()), r.published_at, r.id, lbl);
      end if;
    end if;
  exception when unique_violation then
    perform set_config('app.pick_edit', '', true);
    raise exception 'This match already has a tracked pick on that market for the same model version';
  end;
  perform set_config('app.pick_edit', '', true);

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), case when restoring then 'final_pick_restored_to_ai' else 'final_pick_changed' end, 'report', p_report,
    jsonb_build_object('from_market', r.featured_market, 'from_selection', r.featured_selection, 'to_market', mk, 'to_selection', lbl, 'source', newsrc, 'published', r.published_at is not null, 'note', note));
  return jsonb_build_object('market', mk, 'selection', lbl, 'pick_source', newsrc, 'model_probability', prob, 'odds', od);
end $function$;

revoke execute on function public.admin_set_final_pick(uuid, public.market_type, text, text) from public, anon;
grant execute on function public.admin_set_final_pick(uuid, public.market_type, text, text) to authenticated;
revoke execute on function public.admin_news_trash(uuid, text), public.admin_news_untrash(uuid), public.admin_news_purge(uuid) from public, anon;
grant execute on function public.admin_news_trash(uuid, text), public.admin_news_untrash(uuid), public.admin_news_purge(uuid) to authenticated;
