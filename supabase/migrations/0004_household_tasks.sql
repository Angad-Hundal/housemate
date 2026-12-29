create or replace function public.create_chore(h uuid, p_title text, p_every int, p_rotation uuid[], p_due date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  perform public.require_member(h);
  if p_title is null or length(p_title) < 1 or length(p_title) > 80 then
    raise exception 'bad title';
  end if;
  if p_every is not null and (p_every < 1 or p_every > 365) then
    raise exception 'bad frequency';
  end if;
  if cardinality(p_rotation) < 1 or cardinality(p_rotation) > 12 then
    raise exception 'bad rotation';
  end if;
  if (select count(distinct m) from unnest(p_rotation) m) <> cardinality(p_rotation)
      or (select count(*) from public.members
          where household_id = h and left_at is null and id = any(p_rotation)) <> cardinality(p_rotation) then
    raise exception 'bad rotation';
  end if;
  insert into public.chores(household_id, title, every_days, rotation)
    values (h, p_title, p_every, p_rotation) returning id into c;
  insert into public.chore_turns(chore_id, household_id, member_id, due_on)
    values (c, h, public.next_assignee(c, null, p_due), p_due);
  return c;
end $$;

create or replace function public.set_away(h uuid, p_from date, p_to date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(h);
  if p_to < p_from then raise exception 'bad away period'; end if;
  insert into public.away_periods(household_id, member_id, starts_on, ends_on)
    select h, id, p_from, p_to from public.members
    where household_id = h and user_id = auth.uid() and left_at is null;
  perform public.reassign_open_turns(h);
end $$;

create or replace function public.delete_chore(p_chore uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.chores where id = p_chore;
  perform public.require_member(h);
  delete from public.chores where id = p_chore;
end $$;

create or replace function public.add_shopping_item(h uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare item uuid;
begin
  perform public.require_member(h);
  if p_name is null or length(btrim(p_name)) < 1 or length(p_name) > 80 then
    raise exception 'bad item';
  end if;
  insert into public.shopping_items(household_id, name) values (h, btrim(p_name)) returning id into item;
  return item;
end $$;

create or replace function public.toggle_shopping_item(p_item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.shopping_items where id = p_item;
  perform public.require_member(h);
  update public.shopping_items
    set bought_at = case when bought_at is null then now() else null end
    where id = p_item;
end $$;

create or replace function public.delete_shopping_item(p_item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.shopping_items where id = p_item;
  perform public.require_member(h);
  delete from public.shopping_items where id = p_item;
end $$;

create or replace function public.add_supply(h uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare supply uuid;
begin
  perform public.require_member(h);
  if p_name is null or length(btrim(p_name)) < 1 or length(p_name) > 60 then
    raise exception 'bad supply';
  end if;
  insert into public.supplies(household_id, name) values (h, btrim(p_name)) returning id into supply;
  return supply;
end $$;

create or replace function public.set_supply_low(p_supply uuid, p_low boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.supplies where id = p_supply;
  perform public.require_member(h);
  update public.supplies set is_low = p_low, reminded_on = null where id = p_supply;
end $$;

create or replace function public.delete_supply(p_supply uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.supplies where id = p_supply;
  perform public.require_member(h);
  delete from public.supplies where id = p_supply;
end $$;

create or replace function public.update_house_rules(h uuid, p_rules text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(h);
  if p_rules is null or length(p_rules) > 5000 then raise exception 'bad rules'; end if;
  update public.households set rules = p_rules where id = h;
end $$;

revoke insert, update, delete on public.shopping_items, public.supplies from authenticated;
drop policy if exists house on public.shopping_items;
drop policy if exists house on public.supplies;
grant select on public.shopping_items, public.supplies to authenticated;
create policy read_shopping on public.shopping_items for select to authenticated
  using (public.is_member(household_id));
create policy read_supplies on public.supplies for select to authenticated
  using (public.is_member(household_id));

grant execute on function public.create_chore(uuid,text,int,uuid[],date),
  public.set_away(uuid,date,date), public.delete_chore(uuid),
  public.add_shopping_item(uuid,text), public.toggle_shopping_item(uuid),
  public.delete_shopping_item(uuid), public.add_supply(uuid,text),
  public.set_supply_low(uuid,boolean), public.delete_supply(uuid),
  public.update_house_rules(uuid,text) to authenticated;
