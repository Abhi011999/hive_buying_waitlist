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
 'groups',coalesce((select jsonb_agg(to_jsonb(x) order by x.last_join desc nulls last) from (select g.id,p.name product,c.name category,g.timeline,g.city,g.country,g.target_size,g.closes_at,g.created_at,public.hive_state(g) status,(select count(*) from public.group_members where group_id=g.id) member_count,(select max(joined_at) from public.hive_membership_events where group_id=g.id) last_join,(select count(*) from public.group_messages where group_id=g.id and removed_at is null) messages,(select coalesce(jsonb_object_agg(timing,n),'{}'::jsonb) from (select buying_timeline timing,count(*) n from public.group_members where group_id=g.id group by buying_timeline) b) timelines from public.buying_groups g join public.products p on p.id=g.product_id left join public.categories c on c.id=p.category_id) x),'[]'::jsonb),
 'recent_users',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select u.id,u.email,u.phone,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') name,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,u.created_at,coalesce(l.country,'Unknown') country from auth.users u left join public.profiles p on p.id=u.id left join public.hive_user_locations l on u.id=l.user_id where u.created_at>=since order by u.created_at desc limit 50) x),'[]'::jsonb),
 'tickets',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.hive_support_tickets order by created_at desc limit 100) x),'[]'::jsonb));
end;
$$;

create or replace function public.hive_admin_messages(gid uuid, before_time timestamptz default null, before_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id desc) from (select m.id,m.content,m.created_at,m.removed_at,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') author,m.user_id,u.email,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url from public.group_messages m left join public.profiles p on p.id=m.user_id left join auth.users u on u.id=m.user_id where m.group_id=gid and (before_time is null or (m.created_at,m.id)<(before_time,before_id)) order by m.created_at desc,m.id desc limit 50) x),'[]'::jsonb);
end;
$$;

create or replace function public.hive_admin_group_members(gid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.joined_at desc) from (select m.user_id,coalesce(nullif(p.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),u.phone,'User') name,u.email,u.phone,coalesce(nullif(p.avatar_url,''),nullif(u.raw_user_meta_data->>'avatar_url',''),nullif(u.raw_user_meta_data->>'picture','')) avatar_url,m.joined_at,m.buying_timeline,m.city,coalesce(l.country,'Unknown') country from public.group_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id left join public.hive_user_locations l on l.user_id=m.user_id where m.group_id=gid) x),'[]'::jsonb);
end;
$$;
