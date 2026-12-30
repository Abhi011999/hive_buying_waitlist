begin;

-- Keep existing clients working while applying filters before pagination.
create or replace function public.hive_admin_filtered_users(
  search_text text default '', page_offset integer default 0,
  since_time timestamptz default null, until_time timestamptz default null,
  country_code text default ''
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode = '42501'; end if;
  return (
    with accounts as (
      select u.id,u.email,u.phone,u.created_at,u.last_sign_in_at,
        coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email,u.phone,'User') name,
        coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,
        coalesce(l.country,'Unknown') country,
        case when r.user_id is not null then jsonb_build_object('city',r.city,'region',r.region,'country',r.country,'seen',r.seen) end location
      from auth.users u
      left join public.profiles p on p.id=u.id
      left join public.hive_user_locations l on l.user_id=u.id
      left join public.hive_recent_locations r on r.user_id=u.id
      where (since_time is null or u.created_at>=since_time)
        and (until_time is null or u.created_at<=until_time)
        and (country_code='' or coalesce(l.country,'Unknown')=country_code)
        and (search_text='' or strpos(lower(concat_ws(' ',u.email,u.phone,p.full_name,u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name')),lower(search_text))>0)
    ), page as (
      select a.*,
        (select count(*) from public.group_members m where m.user_id=a.id) groups,
        (select count(*) from public.group_messages m where m.user_id=a.id and m.removed_at is null) messages
      from accounts a order by a.created_at desc,a.id desc limit 50 offset greatest(page_offset,0)
    )
    select jsonb_build_object('total',(select count(*) from accounts),
      'users',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb))
  );
end;
$$;

create or replace function public.hive_admin_users(search_text text default '', page_offset integer default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select public.hive_admin_filtered_users(search_text,page_offset);
$$;

-- Recent joins are historical events, including people who later left.
-- Current memberships use the recorded purchase timeline of each current buyer.
create or replace function public.hive_admin_memberships(
  search_text text default '', page_offset integer default 0,
  since_time timestamptz default null, until_time timestamptz default null,
  current_only boolean default false, purchase_timeline text default '',
  category_name text default ''
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode = '42501'; end if;
  return (
    with membership_rows as (
      select m.id,m.group_id,m.user_id,m.joined_at,m.buying_timeline,true current_member
      from public.group_members m where current_only
        and (purchase_timeline='' or m.buying_timeline=purchase_timeline)
      union all
      select e.id,e.group_id,e.user_id,e.joined_at,null::text,
        exists(select 1 from public.group_members m where m.group_id=e.group_id and m.user_id=e.user_id)
      from public.hive_membership_events e where not current_only
        and (since_time is null or e.joined_at>=since_time)
        and (until_time is null or e.joined_at<=until_time)
    ), matching as (
      select m.*,p.name product,c.name category,g.timeline group_timeline,g.city,g.country,
        public.hive_state(g) group_status,
        coalesce(nullif(pr.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email,u.phone,'Buyer') name,
        u.email,u.phone,
        coalesce(nullif(pr.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url
      from membership_rows m
      join public.buying_groups g on g.id=m.group_id
      join public.products p on p.id=g.product_id
      left join public.categories c on c.id=p.category_id
      join auth.users u on u.id=m.user_id
      left join public.profiles pr on pr.id=u.id
      where (category_name='' or c.name=category_name)
        and (search_text='' or strpos(lower(concat_ws(' ',u.email,u.phone,pr.full_name,u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',p.name,c.name,g.city,g.id::text)),lower(search_text))>0)
    ), page as (
      select * from matching order by joined_at desc,id desc limit 50 offset greatest(page_offset,0)
    )
    select jsonb_build_object('total',(select count(*) from matching),
      'memberships',coalesce((select jsonb_agg(to_jsonb(page) order by joined_at desc,id desc) from page),'[]'::jsonb))
  );
end;
$$;

-- Add the exact reporting cutoff and per-conversation activity to the existing snapshot.
create or replace function public.hive_admin_snapshot(days integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  as_of timestamptz := now();
  since timestamptz := as_of-make_interval(days=>least(greatest(days,1),365));
begin
  if not public.hive_is_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'window_start',since,'window_end',as_of,
    'total_users',(select count(*) from auth.users),
    'new_users',(select count(*) from auth.users where created_at between since and as_of),
    'recent_joins',(select count(*) from public.hive_membership_events where joined_at between since and as_of),
    'active_groups',(select count(*) from public.buying_groups g where public.hive_state(g) in ('open','target_reached','coordinating') and exists(select 1 from public.group_members where group_id=g.id)),
    'messages',(select count(*) from public.group_messages where created_at between since and as_of and removed_at is null),
    'countries',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc) from (
      select coalesce(l.country,'Unknown') country,count(*) from auth.users u
      left join public.hive_user_locations l on u.id=l.user_id where u.created_at between since and as_of group by 1
    ) x),'[]'::jsonb),
    'account_countries',coalesce((select jsonb_agg(distinct coalesce(l.country,'Unknown')) from auth.users u left join public.hive_user_locations l on l.user_id=u.id),'[]'::jsonb),
    'daily',coalesce((select jsonb_agg(to_jsonb(x) order by x."day") from (
      select d::date as "day",
        (select count(*) from auth.users u where u.created_at>=greatest(d,since) and u.created_at<d+interval '1 day' and u.created_at<=as_of) users,
        (select count(*) from public.hive_membership_events m where m.joined_at>=greatest(d,since) and m.joined_at<d+interval '1 day' and m.joined_at<=as_of) joins
      from generate_series(date_trunc('day',since),date_trunc('day',as_of),interval '1 day') d
    ) x),'[]'::jsonb),
    'intent',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc) from (
      select buying_timeline timeline,count(*) from public.group_members group by buying_timeline
    ) x),'[]'::jsonb),
    'groups',coalesce((select jsonb_agg(to_jsonb(x) order by x.last_join desc nulls last,x.id) from (
      select g.id,g.product_id,p.name product,c.name category,g.timeline,g.city,g.country,g.target_size,g.closes_at,g.created_at,public.hive_state(g) status,
        (select count(*) from public.group_members where group_id=g.id) member_count,
        (select max(joined_at) from public.hive_membership_events where group_id=g.id) last_join,
        chat.messages,chat.messages_in_period,latest.created_at last_message_at,latest.preview last_message,latest.is_hive_leader last_message_leader,
        (select coalesce(jsonb_object_agg(timing,n),'{}'::jsonb) from (select buying_timeline timing,count(*) n from public.group_members where group_id=g.id group by buying_timeline) b) timelines
      from public.buying_groups g join public.products p on p.id=g.product_id
      left join public.categories c on c.id=p.category_id
      cross join lateral (
        select count(*) messages,count(*) filter(where created_at between since and as_of) messages_in_period
        from public.group_messages where group_id=g.id and removed_at is null
      ) chat
      left join lateral (
        select created_at,left(content,160) preview,is_hive_leader
        from public.group_messages where group_id=g.id and removed_at is null
        order by created_at desc,id desc limit 1
      ) latest on true
    ) x),'[]'::jsonb),
    'recent_users',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select u.id,u.email,u.phone,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') name,
        coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,
        u.created_at,coalesce(l.country,'Unknown') country
      from auth.users u left join public.profiles p on p.id=u.id left join public.hive_user_locations l on u.id=l.user_id
      where u.created_at between since and as_of order by u.created_at desc limit 50
    ) x),'[]'::jsonb),
    'tickets',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select * from public.hive_support_tickets order by created_at desc limit 100
    ) x),'[]'::jsonb)
  );
end;
$$;

revoke all on function public.hive_admin_filtered_users(text,integer,timestamptz,timestamptz,text),
  public.hive_admin_memberships(text,integer,timestamptz,timestamptz,boolean,text,text) from public,anon,authenticated;
grant execute on function public.hive_admin_filtered_users(text,integer,timestamptz,timestamptz,text),
  public.hive_admin_memberships(text,integer,timestamptz,timestamptz,boolean,text,text) to authenticated;

commit;
