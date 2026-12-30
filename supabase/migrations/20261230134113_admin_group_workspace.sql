begin;

alter table public.group_messages add column is_hive_leader boolean not null default false;
-- Existing column-level INSERT grants exclude the leader flag.
create index if not exists hive_messages_user_idx on public.group_messages(user_id,group_id,created_at desc);
create index if not exists hive_membership_user_idx on public.hive_membership_events(user_id,group_id,joined_at desc);

create or replace function public.hive_admin_send_message(gid uuid, message_text text) returns uuid
language plpgsql security definer set search_path='' as $$
declare g public.buying_groups; mid uuid; pid uuid;
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  if message_text is null or length(trim(message_text)) not between 1 and 1000 then
    raise exception 'Invalid message' using errcode='22023';
  end if;
  select product_id into strict pid from public.buying_groups where id=gid;
  perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
  select * into strict g from public.buying_groups where id=gid for update;
  if public.hive_state(g) not in ('open','target_reached','coordinating') then
    raise exception 'Discussion closed' using errcode='PT409';
  end if;
  insert into public.group_messages(product_id,group_id,user_id,content,is_hive_leader)
    values(g.product_id,g.id,auth.uid(),trim(message_text),true) returning id into mid;
  return mid;
end;
$$;

-- Keep only named product interactions, aggregated per account, product and action.
create table public.hive_product_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  action text not null check(action in ('product_view','join_opened','timeline_selected')),
  detail text not null default '',
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  occurrences bigint not null default 1,
  primary key(user_id,product_id,action,detail),
  check ((action='timeline_selected' and detail in ('immediately','1_2_weeks','after_month'))
      or (action<>'timeline_selected' and detail=''))
);
alter table public.hive_product_activity enable row level security;
revoke all on public.hive_product_activity from public,anon,authenticated;

create or replace function public.hive_record_product_activity(pid uuid, event_action text, event_detail text default '') returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Forbidden' using errcode='42501'; end if;
  if not exists(select 1 from public.products where id=pid) then return; end if;
  insert into public.hive_product_activity(user_id,product_id,action,detail)
    values(auth.uid(),pid,event_action,coalesce(event_detail,''))
  on conflict(user_id,product_id,action,detail) do update
    set last_at=now(), occurrences=hive_product_activity.occurrences+1
    where hive_product_activity.last_at < now()-interval '10 seconds';
end;
$$;

create or replace function public.hive_admin_users(search_text text default '', page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  with accounts as (
    select u.id, u.email, u.phone, u.created_at, u.last_sign_in_at,
      coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email,u.phone,'User') name,
      coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,
      coalesce(l.country,'Unknown') country,
      case when r.user_id is not null then jsonb_build_object('city',r.city,'region',r.region,'country',r.country,'seen',r.seen) end location
    from auth.users u left join public.profiles p on p.id=u.id
      left join public.hive_user_locations l on l.user_id=u.id
      left join public.hive_recent_locations r on r.user_id=u.id
    where search_text='' or strpos(lower(concat_ws(' ',u.email,u.phone,p.full_name,u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name')),lower(search_text))>0
  ), page as (
    select a.*,
      (select count(*) from public.group_members m where m.user_id=a.id) groups,
      (select count(*) from public.group_messages m where m.user_id=a.id and m.removed_at is null) messages
    from accounts a order by a.created_at desc,a.id desc limit 50 offset greatest(page_offset,0)
  )
  select jsonb_build_object('total',(select count(*) from accounts),
    'users',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb)) into result;
  return result;
end;
$$;

create or replace function public.hive_admin_user_activity(uid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  if not exists(select 1 from auth.users where id=uid) then return null; end if;
  return jsonb_build_object(
    'groups',coalesce((select jsonb_agg(to_jsonb(x) order by x.last_activity desc) from (
      select g.id,g.product_id,p.name product,g.timeline,g.city,g.country,public.hive_state(g) status,
        e.joined_at, e.joins, m.user_id is not null active, m.buying_timeline,
        m.city member_city,
        (select count(*) from public.group_messages msg where msg.user_id=uid and msg.group_id=g.id and msg.removed_at is null) messages,
        greatest(e.joined_at,(select max(msg.created_at) from public.group_messages msg where msg.user_id=uid and msg.group_id=g.id)) last_activity
      from public.buying_groups g join public.products p on p.id=g.product_id
      left join (select group_id,max(joined_at) joined_at,count(*) joins from public.hive_membership_events where user_id=uid group by group_id) e on e.group_id=g.id
      left join public.group_members m on m.group_id=g.id and m.user_id=uid
      where e.group_id is not null or m.user_id is not null or exists(select 1 from public.group_messages msg where msg.user_id=uid and msg.group_id=g.id)
    ) x),'[]'::jsonb),
    'interactions',coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc) from (
      select a.product_id,p.name product,a.action,a.detail,a.first_at,a.last_at,a.occurrences
      from public.hive_product_activity a join public.products p on p.id=a.product_id
      where a.user_id=uid order by a.last_at desc limit 100
    ) x),'[]'::jsonb));
end;
$$;

revoke all on function public.hive_admin_send_message(uuid,text),public.hive_record_product_activity(uuid,text,text),
  public.hive_admin_users(text,integer),public.hive_admin_user_activity(uuid) from public,anon,authenticated;
grant execute on function public.hive_admin_send_message(uuid,text),public.hive_record_product_activity(uuid,text,text),
  public.hive_admin_users(text,integer),public.hive_admin_user_activity(uuid) to authenticated;

create or replace function public.hive_admin_snapshot(days integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare since timestamptz := now()-make_interval(days=>least(greatest(days,1),365));
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return jsonb_build_object(
 'total_users',(select count(*) from auth.users),
 'new_users',(select count(*) from auth.users where created_at>=since),
 'recent_joins',(select count(*) from public.hive_membership_events where joined_at>=since),
 'active_groups',(select count(*) from public.buying_groups g where public.hive_state(g) in ('open','target_reached','coordinating') and exists(select 1 from public.group_members where group_id=g.id)),
 'messages',(select count(*) from public.group_messages where created_at>=since and removed_at is null),
 'countries',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc) from (select coalesce(l.country,'Unknown') country,count(*) from auth.users u left join public.hive_user_locations l on l.user_id=u.id where u.created_at>=since group by 1) x),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(x) order by x."day") from (select d::date as "day",(select count(*) from auth.users u where u.created_at>=greatest(d,since) and u.created_at<d+interval '1 day') users,(select count(*) from public.hive_membership_events m where m.joined_at>=greatest(d,since) and m.joined_at<d+interval '1 day') joins from generate_series(date_trunc('day',since),date_trunc('day',now()),interval '1 day') d) x),'[]'::jsonb),
 'intent',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc) from (select buying_timeline timeline,count(*) from public.group_members group by buying_timeline) x),'[]'::jsonb),
 'groups',coalesce((select jsonb_agg(to_jsonb(x) order by x.last_join desc nulls last) from (select g.id,g.product_id,p.name product,c.name category,g.timeline,g.city,g.country,g.target_size,g.closes_at,g.created_at,public.hive_state(g) status,(select count(*) from public.group_members where group_id=g.id) member_count,(select max(joined_at) from public.hive_membership_events where group_id=g.id) last_join,(select count(*) from public.group_messages where group_id=g.id and removed_at is null) messages,(select coalesce(jsonb_object_agg(timing,n),'{}'::jsonb) from (select buying_timeline timing,count(*) n from public.group_members where group_id=g.id group by buying_timeline) b) timelines from public.buying_groups g join public.products p on p.id=g.product_id left join public.categories c on c.id=p.category_id) x),'[]'::jsonb),
 'recent_users',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select u.id,u.email,u.phone,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') name,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,u.created_at,coalesce(l.country,'Unknown') country from auth.users u left join public.profiles p on p.id=u.id left join public.hive_user_locations l on u.id=l.user_id where u.created_at>=since order by u.created_at desc limit 50) x),'[]'::jsonb),
 'tickets',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.hive_support_tickets order by created_at desc limit 100) x),'[]'::jsonb));
end;
$$;

create or replace function public.hive_admin_messages(gid uuid, before_time timestamptz default null, before_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id desc) from (select m.id,m.content,m.created_at,m.removed_at,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') author,m.user_id,m.is_hive_leader,u.email,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url from public.group_messages m left join public.profiles p on p.id=m.user_id left join auth.users u on u.id=m.user_id where m.group_id=gid and (before_time is null or (m.created_at,m.id)<(before_time,before_id)) order by m.created_at desc,m.id desc limit 50) x),'[]'::jsonb);
end;
$$;

create or replace function public.hive_admin_group_members(gid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.joined_at desc) from (select m.user_id,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') name,u.email,u.phone,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,(select count(*) from public.group_messages msg where msg.group_id=m.group_id and msg.user_id=m.user_id and msg.removed_at is null and not msg.is_hive_leader) messages,m.joined_at,m.buying_timeline,m.city,coalesce(l.country,'Unknown') country from public.group_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id left join public.hive_user_locations l on l.user_id=m.user_id where m.group_id=gid) x),'[]'::jsonb);
end;
$$;

create or replace function public.hive_chat_page(pid uuid, before_time timestamptz default null,
  before_id uuid default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('groupId', m.group_id, 'messages', (
    select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc,page.id desc),'[]'::jsonb)
    from (
      select x.id,x.content,x.created_at,x.user_id,x.is_hive_leader,
        case when x.is_hive_leader then null else jsonb_build_object('full_name',p.full_name,'avatar_url',p.avatar_url) end profiles
      from public.group_messages x left join public.profiles p on p.id=x.user_id
      where x.group_id=m.group_id and x.removed_at is null
        and (before_time is null or (x.created_at,x.id)<(before_time,before_id))
      order by x.created_at desc,x.id desc limit 51
    ) page
  ))
  from public.group_members m where m.product_id=pid and m.user_id=(select auth.uid());
$$;

commit;
