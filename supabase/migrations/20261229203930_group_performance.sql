begin;

-- One request for the signed-in buyer's memberships and last visible messages.
create or replace function public.hive_my_groups() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'membership', jsonb_build_object('id', m.id, 'product_id', m.product_id,
      'products', jsonb_build_object('id',p.id,'name',p.name,'brand',p.brand,
        'image_url',p.image_url,'discount_label',p.discount_label)),
    'group', public.hive_group_detail(m.product_id),
    'message', (select jsonb_build_object('content',x.content,'created_at',x.created_at)
      from public.group_messages x where x.group_id=m.group_id and x.removed_at is null
      order by x.created_at desc,x.id desc limit 1)
  ) order by m.joined_at desc), '[]'::jsonb)
  from public.group_members m join public.products p on p.id=m.product_id
  where m.user_id=(select auth.uid());
$$;

-- RLS and the explicit owner join both scope the cursor to one conversation.
create or replace function public.hive_chat_page(pid uuid, before_time timestamptz default null,
  before_id uuid default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('groupId', m.group_id, 'messages', (
    select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc,page.id desc),'[]'::jsonb)
    from (
      select x.id,x.content,x.created_at,x.user_id,
        jsonb_build_object('full_name',p.full_name,'avatar_url',p.avatar_url) profiles
      from public.group_messages x left join public.profiles p on p.id=x.user_id
      where x.group_id=m.group_id and x.removed_at is null
        and (before_time is null or (x.created_at,x.id)<(before_time,before_id))
      order by x.created_at desc,x.id desc limit 51
    ) page
  ))
  from public.group_members m where m.product_id=pid and m.user_id=(select auth.uid());
$$;

-- Serialize transitions with group joins. The UI must confirm the state it displayed.
create or replace function public.hive_confirm_status(gid uuid, expected text, next_status text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  product uuid;
  current_group public.buying_groups;
begin
  if not public.hive_is_admin() then raise exception 'Forbidden'; end if;
  select product_id into strict product from public.buying_groups where id=gid;
  perform pg_advisory_xact_lock(hashtextextended(product::text,0));
  select * into strict current_group from public.buying_groups where id=gid for update;
  if public.hive_state(current_group) is distinct from expected or expected=next_status
    or (expected='target_reached' and next_status='open') then
    raise exception 'Group state changed' using errcode='PT409';
  end if;
  perform public.hive_admin_group_status(gid,next_status);
  select * into strict current_group from public.buying_groups where id=gid;
  return public.hive_state(current_group);
end;
$$;
revoke execute on function public.hive_admin_group_status(uuid,text) from authenticated;
revoke all on function public.hive_my_groups(), public.hive_chat_page(uuid,timestamptz,uuid),
  public.hive_confirm_status(uuid,text,text) from public, anon;
grant execute on function public.hive_my_groups(), public.hive_chat_page(uuid,timestamptz,uuid),
  public.hive_confirm_status(uuid,text,text) to authenticated;


-- Keep the latest approximate location independent from the signup country.
create table public.hive_recent_locations (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  city text check (length(city)<=100),
  region text check (length(region)<=8),
  country text not null check (country ~ '^[A-Z]{2}$'),
  seen timestamptz not null default now()
);
alter table public.hive_recent_locations enable row level security;
revoke all on public.hive_recent_locations from public, anon, authenticated;
grant select,insert,update on public.hive_recent_locations to authenticated;
create policy location_read on public.hive_recent_locations for select to authenticated
  using (user_id=(select auth.uid()) or (select public.hive_is_admin()));
create policy location_insert on public.hive_recent_locations for insert to authenticated
  with check (user_id=(select auth.uid()) and seen between now()-interval '1 minute' and now()+interval '1 minute');
create policy location_update on public.hive_recent_locations for update to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()) and seen between now()-interval '1 minute' and now()+interval '1 minute');

commit;
