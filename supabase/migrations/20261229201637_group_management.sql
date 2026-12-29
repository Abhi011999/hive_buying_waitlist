begin;

create table if not exists public.buying_groups (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  timeline text not null check (timeline in ('immediately','1_2_weeks','after_month','legacy')),
  city text not null default '',
  country text not null default '',
  target_size integer not null check (target_size > 0),
  created_at timestamptz not null default now(),
  closes_at timestamptz,
  status text not null default 'open' check (status in ('open','coordinating','completed','cancelled'))
);
create index if not exists buying_groups_match_idx on public.buying_groups(product_id,timeline,country,city,closes_at);
alter table public.buying_groups enable row level security;

alter table public.group_members add column if not exists group_id uuid references public.buying_groups(id);
alter table public.group_messages add column if not exists group_id uuid references public.buying_groups(id);
alter table public.group_messages add column if not exists removed_at timestamptz;
alter table public.group_messages add column if not exists removed_by uuid;

-- Keep previous product-wide discussions together. New memberships use matched groups.
insert into public.buying_groups(product_id,timeline,target_size,created_at)
select p.id,'legacy',greatest(coalesce(p.target_group_size,1),1),coalesce(min(m.joined_at),now())
from public.products p left join public.group_members m on m.product_id=p.id
where exists(select 1 from public.group_members x where x.product_id=p.id and x.group_id is null)
   or exists(select 1 from public.group_messages x where x.product_id=p.id and x.group_id is null)
group by p.id,p.target_group_size;
update public.group_members m set group_id=g.id from public.buying_groups g
where m.group_id is null and g.product_id=m.product_id and g.timeline='legacy';
update public.group_messages m set group_id=g.id from public.buying_groups g
where m.group_id is null and g.product_id=m.product_id and g.timeline='legacy';
create index if not exists group_members_group_idx on public.group_members(group_id,user_id);
create table public.hive_membership_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.buying_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now()
);
alter table public.hive_membership_events enable row level security;
create index hive_membership_events_time_idx on public.hive_membership_events(joined_at desc);
create index hive_membership_events_group_idx on public.hive_membership_events(group_id,joined_at desc);
insert into public.hive_membership_events(group_id,user_id,joined_at)
select group_id,user_id,joined_at from public.group_members where group_id is not null;
create index if not exists group_messages_group_time_idx on public.group_messages(group_id,created_at desc,id desc) where removed_at is null;

create table if not exists public.hive_user_locations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  recorded_at timestamptz not null default now()
);
alter table public.hive_user_locations enable row level security;
create table if not exists public.hive_group_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.buying_groups(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  seen_status text,
  primary key(user_id,group_id)
);
alter table public.hive_group_reads enable row level security;
insert into public.hive_group_reads(user_id,group_id,last_read_at,seen_status)
select r.user_id,g.id,r.last_read_at,'open' from public.group_read_status r
join public.buying_groups g on g.product_id=r.product_id and g.timeline='legacy'
join auth.users u on u.id=r.user_id
on conflict do nothing;
create table if not exists public.hive_support_tickets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null, email text, phone text not null, message text not null
);
alter table public.hive_support_tickets enable row level security;

create or replace function public.hive_is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null
    and lower(email) in ('namanworks7@gmail.com','abhi.dubey011999@gmail.com','abh.idubey011999@gmail.com'));
$$;
create or replace function public.hive_is_member(gid uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.group_members where group_id=gid and user_id=auth.uid());
$$;
create or replace function public.hive_state(g public.buying_groups) returns text
language sql stable security definer set search_path='' as $$
  select case when g.status <> 'open' then g.status
    when (select count(*) from public.group_members where group_id=g.id)>=g.target_size then 'target_reached'
    when g.closes_at <= now() then 'expired' else 'open' end;
$$;
-- Guard direct writes and direct message access alongside existing product-level policies.
alter table public.group_members enable row level security;
alter table public.group_messages enable row level security;
create policy hive_members_select_guard on public.group_members as restrictive for select to public using (user_id=auth.uid());
create policy hive_members_own_select on public.group_members for select to authenticated using (user_id=auth.uid());
-- During rollout, old application routes may still write the four original fields.
-- Column grants prohibit clients from assigning their own group ID or join timestamp.
revoke insert,update on public.group_members from public,anon,authenticated;
grant insert(product_id,user_id,buying_timeline,city), update(product_id,user_id,buying_timeline,city) on public.group_members to authenticated;
create policy hive_members_owner_insert on public.group_members for insert to authenticated with check (user_id=auth.uid());
create policy hive_members_owner_insert_guard on public.group_members as restrictive for insert to public with check (user_id=auth.uid());
create policy hive_members_owner_update on public.group_members for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy hive_members_owner_update_guard on public.group_members as restrictive for update to public using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy hive_members_no_direct_delete on public.group_members as restrictive for delete to public using (false);
create policy hive_messages_member_select on public.group_messages for select to authenticated using (public.hive_is_member(group_id) and removed_at is null);
create policy hive_messages_cohort_guard on public.group_messages as restrictive for select to public using (public.hive_is_member(group_id) and removed_at is null);
revoke insert on public.group_messages from public,anon,authenticated;
grant insert(product_id,user_id,content,group_id) on public.group_messages to authenticated;
create policy hive_messages_member_insert on public.group_messages for insert to authenticated with check (user_id=auth.uid() and public.hive_is_member(group_id));
create policy hive_messages_insert_guard on public.group_messages as restrictive for insert to public with check (user_id=auth.uid() and public.hive_is_member(group_id) and removed_at is null and removed_by is null and length(trim(content)) between 1 and 1000 and exists(select 1 from public.buying_groups g where g.id=group_id and g.product_id=group_messages.product_id and public.hive_state(g) in ('open','target_reached','coordinating')));
create policy hive_messages_no_direct_update on public.group_messages as restrictive for update to public using (false);
create policy hive_messages_no_direct_delete on public.group_messages as restrictive for delete to public using (false);
grant select on public.buying_groups to authenticated;
create policy hive_group_member_select on public.buying_groups for select to authenticated using (public.hive_is_member(id));

create or replace function public.hive_record_country(code text) returns void
language sql security definer set search_path='' as $$
  insert into public.hive_user_locations(user_id,country) select auth.uid(),upper(code)
  where auth.uid() is not null and upper(code) ~ '^[A-Z]{2}$'
    and exists(select 1 from auth.users where id=auth.uid() and created_at>=now()-interval '1 day')
  on conflict do nothing;
$$;
-- Both the new RPC and older product-level writes use the same group matching rules.
create or replace function public.hive_resolve_group(pid uuid, uid uuid, timing text, place text, nation text, preserve_legacy boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare gid uuid; target integer; old_group uuid; country_code text; city_name text;
begin
  if uid is null or uid is distinct from auth.uid() then raise exception 'Sign in required'; end if;
  if timing is null or timing not in ('immediately','1_2_weeks','after_month') then raise exception 'Invalid timeline'; end if;
  if length(coalesce(place,''))>100 then raise exception 'Invalid city'; end if;
  country_code := upper(coalesce(nation,''));
  if country_code <> '' and country_code !~ '^[A-Z]{2}$' then raise exception 'Invalid country'; end if;
  city_name := lower(trim(coalesce(place,'')));
  perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
  select greatest(coalesce(target_group_size,1),1) into target from public.products where id=pid;
  if target is null then raise exception 'Product not found'; end if;
  select group_id into old_group from public.group_members where product_id=pid and user_id=uid;
  select g.id into gid from public.buying_groups g join public.group_members m on m.group_id=g.id and m.user_id=uid
  where g.id=old_group and public.hive_state(g) in ('open','target_reached','coordinating')
    and ((g.timeline=timing and g.city=city_name and g.country=country_code)
      or (preserve_legacy and g.timeline='legacy' and m.buying_timeline=timing and lower(trim(coalesce(m.city,'')))=city_name));
  if gid is not null then return gid; end if;
  select id into gid from public.buying_groups where product_id=pid and timeline=timing and city=city_name and country=country_code and status='open' and closes_at > now() and public.hive_state(buying_groups)='open' order by created_at limit 1;
  if gid is null then
    insert into public.buying_groups(product_id,timeline,city,country,target_size,closes_at)
    values(pid,timing,city_name,country_code,target,now()+case timing when 'immediately' then interval '3 days' when '1_2_weeks' then interval '14 days' else interval '60 days' end) returning id into gid;
  end if;
  return gid;
end;
$$;
create or replace function public.hive_assign_member_group() returns trigger
language plpgsql security definer set search_path='' as $$
declare existing_country text;
begin
  if TG_OP='UPDATE' then
    if new.product_id is distinct from old.product_id or new.user_id is distinct from old.user_id then raise exception 'Membership identity cannot change'; end if;
  end if;
  if new.group_id is null or (TG_OP='UPDATE' and new.group_id=old.group_id and (new.buying_timeline is distinct from old.buying_timeline or lower(trim(coalesce(new.city,''))) is distinct from lower(trim(coalesce(old.city,''))))) then
    select nullif(g.country,'') into existing_country from public.group_members m join public.buying_groups g on g.id=m.group_id where m.user_id=new.user_id and m.product_id=new.product_id;
    if existing_country is null then select country into existing_country from public.hive_user_locations where user_id=new.user_id; end if;
    new.group_id := public.hive_resolve_group(new.product_id,new.user_id,new.buying_timeline,new.city,existing_country,true);
  end if;
  if TG_OP='UPDATE' and new.group_id is distinct from old.group_id then new.joined_at:=now(); end if;
  return new;
end;
$$;
create trigger hive_assign_member_group before insert or update on public.group_members for each row execute function public.hive_assign_member_group();
create or replace function public.hive_log_membership() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if TG_OP='INSERT' or new.group_id is distinct from old.group_id then
    insert into public.hive_membership_events(group_id,user_id,joined_at) values(new.group_id,new.user_id,new.joined_at);
  end if;
  return new;
end;
$$;
create trigger hive_log_membership after insert or update on public.group_members for each row execute function public.hive_log_membership();
create or replace function public.hive_assign_message_group() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.group_id is null then
    select group_id into new.group_id from public.group_members where product_id=new.product_id and user_id=new.user_id and user_id=auth.uid();
  end if;
  return new;
end;
$$;
create trigger hive_assign_message_group before insert on public.group_messages for each row execute function public.hive_assign_message_group();
create or replace function public.hive_sync_legacy_read() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.hive_group_reads(user_id,group_id,last_read_at)
  select m.user_id,m.group_id,new.last_read_at from public.group_members m where m.user_id=new.user_id and m.product_id=new.product_id and m.user_id=auth.uid()
  on conflict(user_id,group_id) do update set last_read_at=greatest(hive_group_reads.last_read_at,excluded.last_read_at);
  return new;
end;
$$;
create trigger hive_sync_legacy_read after insert or update on public.group_read_status for each row execute function public.hive_sync_legacy_read();
create or replace function public.hive_join_group(pid uuid, timing text, place text, nation text) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); gid uuid; previous uuid;
begin
  gid := public.hive_resolve_group(pid,uid,timing,place,nation,false);
  select group_id into previous from public.group_members where product_id=pid and user_id=uid;
  if gid=previous then return gid; end if;
  insert into public.group_members(product_id,user_id,buying_timeline,city,group_id,joined_at)
  values(pid,uid,timing,nullif(lower(trim(coalesce(place,''))),''),gid,now())
  on conflict(product_id,user_id) do update set buying_timeline=excluded.buying_timeline,city=excluded.city,group_id=excluded.group_id,joined_at=excluded.joined_at;
  return gid;
end;
$$;
create or replace function public.hive_leave_group(pid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
  delete from public.group_members where product_id=pid and user_id=auth.uid();
end;
$$;
create or replace function public.hive_group_detail(pid uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',g.id,'timeline',g.timeline,'city',g.city,'country',g.country,'target_size',g.target_size,'closes_at',g.closes_at,'status',public.hive_state(g),'member_count',(select count(*) from public.group_members where group_id=g.id),'buying_timeline',m.buying_timeline,'member_city',m.city)
  from public.group_members m join public.buying_groups g on g.id=m.group_id where m.product_id=pid and m.user_id=auth.uid();
$$;
create or replace function public.hive_unread() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(product_id,n),'{}'::jsonb) from (
    select m.product_id,count(msg.id) n from public.group_members m
    left join public.hive_group_reads r on r.group_id=m.group_id and r.user_id=m.user_id
    join public.group_messages msg on msg.group_id=m.group_id and msg.removed_at is null and msg.user_id<>m.user_id and msg.created_at>coalesce(r.last_read_at,m.joined_at)
    where m.user_id=auth.uid() group by m.product_id
  ) x;
$$;
create or replace function public.hive_mark_read(pid uuid, mark_status boolean default false) returns void
language sql security definer set search_path='' as $$
  insert into public.hive_group_reads(user_id,group_id,last_read_at,seen_status)
  select m.user_id,m.group_id,case when mark_status then m.joined_at else now() end,case when mark_status then public.hive_state(g) else null end
  from public.group_members m join public.buying_groups g on g.id=m.group_id where m.user_id=auth.uid() and m.product_id=pid
  on conflict(user_id,group_id) do update set last_read_at=case when mark_status then hive_group_reads.last_read_at else excluded.last_read_at end,seen_status=coalesce(excluded.seen_status,hive_group_reads.seen_status);
$$;
create or replace function public.hive_notifications() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('product_id',p.id,'product',p.name,'group_id',g.id,'status',public.hive_state(g),'unread',r.seen_status is distinct from public.hive_state(g),'closes_at',g.closes_at) order by m.joined_at desc),'[]'::jsonb)
 from public.group_members m join public.buying_groups g on g.id=m.group_id join public.products p on p.id=m.product_id left join public.hive_group_reads r on r.group_id=g.id and r.user_id=m.user_id where m.user_id=auth.uid();
$$;
create or replace function public.hive_product_counts(product_ids uuid[]) returns table(product_id uuid, member_count bigint, closest_count bigint)
language sql stable security definer set search_path='' as $$
  select p.id, (select count(*) from public.group_members m where m.product_id=p.id),
    coalesce((select max(n) from (select count(*) n from public.group_members m join public.buying_groups g on g.id=m.group_id where g.product_id=p.id and public.hive_state(g) in ('open','target_reached','coordinating') group by m.group_id) x),0)
  from public.products p where p.id=any(product_ids);
$$;
create or replace function public.get_member_counts(product_ids uuid[]) returns table(product_id uuid,member_count bigint)
language sql stable security definer set search_path='' as $$
 select c.product_id,c.member_count from public.hive_product_counts(product_ids) c;
$$;
create or replace function public.get_unread_counts(p_user_id uuid,product_ids uuid[]) returns table(product_id uuid,unread_count bigint)
language sql stable security definer set search_path='' as $$
 select k::uuid,v::bigint from jsonb_each_text(public.hive_unread()) as x(k,v) where p_user_id=auth.uid() and k::uuid=any(product_ids);
$$;
revoke all on function public.get_member_counts(uuid[]),public.get_unread_counts(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.get_member_counts(uuid[]) to anon,authenticated;
grant execute on function public.get_unread_counts(uuid,uuid[]) to authenticated;
create or replace function public.hive_public_stats() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('users',(select count(*) from auth.users where email_confirmed_at is not null or phone_confirmed_at is not null),'categories',coalesce((select jsonb_agg(jsonb_build_object('slug',c.slug,'groups',(select count(*) from public.buying_groups g join public.products p on p.id=g.product_id where p.category_id=c.id and public.hive_state(g) in ('open','target_reached','coordinating') and exists(select 1 from public.group_members where group_id=g.id)),'members',(select count(distinct m.user_id) from public.group_members m join public.products p on p.id=m.product_id where p.category_id=c.id))) from public.categories c),'[]'::jsonb));
$$;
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
 'recent_users',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select u.id,u.email,u.phone,u.created_at,coalesce(l.country,'Unknown') country from auth.users u left join public.hive_user_locations l on u.id=l.user_id where u.created_at>=since order by u.created_at desc limit 50) x),'[]'::jsonb),
 'tickets',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.hive_support_tickets order by created_at desc limit 100) x),'[]'::jsonb));
end;
$$;
create or replace function public.hive_admin_messages(gid uuid, before_time timestamptz default null, before_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id desc) from (select m.id,m.content,m.created_at,m.removed_at,coalesce(p.full_name,u.raw_user_meta_data->>'full_name',u.email,'User') author from public.group_messages m left join public.profiles p on p.id=m.user_id left join auth.users u on u.id=m.user_id where m.group_id=gid and (before_time is null or (m.created_at,m.id)<(before_time,before_id)) order by m.created_at desc,m.id desc limit 50) x),'[]'::jsonb);
end;
$$;
create or replace function public.hive_admin_remove_message(mid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 update public.group_messages set removed_at=now(),removed_by=auth.uid() where id=mid and removed_at is null;
end;
$$;
create or replace function public.hive_admin_group_status(gid uuid,new_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 if new_status not in ('open','coordinating','completed','cancelled') then raise exception 'Invalid status'; end if;
 update public.buying_groups set status=new_status, closes_at=case when new_status='open' and closes_at<=now() then now()+case timeline when 'immediately' then interval '3 days' when '1_2_weeks' then interval '14 days' else interval '60 days' end else closes_at end where id=gid;
end;
$$;
create or replace function public.hive_admin_catalogue() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return jsonb_build_object(
 'products',coalesce((select jsonb_agg(to_jsonb(x) order by x.name) from (select id,name,slug,brand,description,image_url,category_id,subcategory_id,target_group_size from public.products) x),'[]'::jsonb),
 'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.categories),'[]'::jsonb),
 'subcategories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category_id',category_id,'name',name) order by name) from public.subcategories),'[]'::jsonb));
end;
$$;
create or replace function public.hive_admin_save_product(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare pid uuid; cat uuid; subcat uuid; title text; product_slug text; product_target integer; image text;
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 pid := nullif(payload->>'id','')::uuid;
 cat := (payload->>'category_id')::uuid;
 subcat := nullif(payload->>'subcategory_id','')::uuid;
 title := trim(payload->>'name'); product_slug := trim(payload->>'slug'); product_target := (payload->>'target_group_size')::integer;
 image := nullif(trim(payload->>'image_url'),'');
 if title is null or length(title) not between 1 and 160 or product_slug is null or product_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or product_target is null or product_target not between 1 and 100000 then raise exception 'Invalid product'; end if;
 if not exists(select 1 from public.categories where id=cat) then raise exception 'Invalid category'; end if;
 if subcat is not null and not exists(select 1 from public.subcategories where id=subcat and category_id=cat) then raise exception 'Invalid subcategory'; end if;
 if image is not null and image !~ '^(/[^/]|https://)' then raise exception 'Invalid image URL'; end if;
 if pid is null then
   insert into public.products(name,slug,brand,description,image_url,category_id,subcategory_id,target_group_size)
   values(title,product_slug,nullif(payload->>'brand',''),nullif(payload->>'description',''),image,cat,subcat,product_target) returning id into pid;
 else
   update public.products set name=title,slug=product_slug,brand=nullif(payload->>'brand',''),description=nullif(payload->>'description',''),image_url=image,category_id=cat,subcategory_id=subcat,target_group_size=product_target where id=pid;
   if not found then raise exception 'Product not found'; end if;
 end if;
 return pid;
end;
$$;
create or replace function public.hive_admin_group_members(gid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.joined_at desc) from (select m.user_id,coalesce(p.full_name,u.email,u.phone,'Buyer') name,m.joined_at,m.buying_timeline,m.city,coalesce(l.country,'Unknown') country from public.group_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id left join public.hive_user_locations l on l.user_id=m.user_id where m.group_id=gid) x),'[]'::jsonb);
end;
$$;
create or replace function public.hive_support_request(ticket_name text,ticket_email text,ticket_phone text,ticket_message text) returns uuid
language plpgsql security definer set search_path='' as $$
declare ticket_id uuid;
begin
 if ticket_name is null or ticket_phone is null or ticket_message is null or length(trim(ticket_name)) not between 2 and 100 or ticket_phone !~ '^\+?[0-9]{10,15}$' or length(ticket_message) not between 1 and 4000 or length(coalesce(ticket_email,''))>254 then raise exception 'Invalid support request'; end if;
 if exists(select 1 from public.hive_support_tickets where phone=ticket_phone and created_at>now()-interval '1 minute') then raise exception 'Please wait before submitting another request'; end if;
 insert into public.hive_support_tickets(name,email,phone,message) values(trim(ticket_name),nullif(ticket_email,''),ticket_phone,trim(ticket_message)) returning id into ticket_id;
 return ticket_id;
end;
$$;
-- Expose only intended RPCs. Never expose auth.users or private support data as tables.
revoke all on function public.hive_resolve_group(uuid,uuid,text,text,text,boolean),public.hive_assign_member_group(),public.hive_log_membership(),public.hive_assign_message_group(),public.hive_sync_legacy_read() from public,anon,authenticated;
revoke all on function public.hive_is_admin(),public.hive_is_member(uuid),public.hive_state(public.buying_groups),public.hive_record_country(text),public.hive_join_group(uuid,text,text,text),public.hive_leave_group(uuid),public.hive_group_detail(uuid),public.hive_unread(),public.hive_mark_read(uuid,boolean),public.hive_notifications(),public.hive_product_counts(uuid[]),public.hive_public_stats(),public.hive_admin_snapshot(integer),public.hive_admin_messages(uuid,timestamptz,uuid),public.hive_admin_remove_message(uuid),public.hive_admin_group_status(uuid,text),public.hive_admin_catalogue(),public.hive_admin_save_product(jsonb),public.hive_admin_group_members(uuid),public.hive_support_request(text,text,text,text) from public,anon,authenticated;
grant execute on function public.hive_is_admin(),public.hive_is_member(uuid),public.hive_state(public.buying_groups),public.hive_record_country(text),public.hive_join_group(uuid,text,text,text),public.hive_leave_group(uuid),public.hive_group_detail(uuid),public.hive_unread(),public.hive_mark_read(uuid,boolean),public.hive_notifications(),public.hive_admin_snapshot(integer),public.hive_admin_messages(uuid,timestamptz,uuid),public.hive_admin_remove_message(uuid),public.hive_admin_group_status(uuid,text),public.hive_admin_catalogue(),public.hive_admin_save_product(jsonb),public.hive_admin_group_members(uuid) to authenticated;
grant execute on function public.hive_product_counts(uuid[]),public.hive_public_stats(),public.hive_support_request(text,text,text,text) to anon,authenticated;
grant execute on function public.hive_is_member(uuid) to anon;
commit;
