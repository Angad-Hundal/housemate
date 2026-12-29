create or replace function public.insert_expense(h uuid, p_payer uuid, p_amount int, p_desc text,
  p_date date, p_members uuid[], p_shares int[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e uuid; n int := cardinality(p_members); s int[] := p_shares;
begin
  perform public.require_member(h);
  if n is null or n < 1 or n > 12 or p_amount < 1 or p_amount > 10000000 then
    raise exception 'invalid expense';
  end if;
  if exists(select 1 from unnest(p_members) m
      where m is null or not exists(select 1 from public.members
        where id = m and household_id = h and left_at is null)) then
    raise exception 'bad member';
  end if;
  if (select count(distinct m) from unnest(p_members) m) <> n then
    raise exception 'duplicate member';
  end if;
  if not exists(select 1 from public.members
      where id = p_payer and household_id = h and left_at is null) then
    raise exception 'bad payer';
  end if;
  if s is null then
    select array_agg(p_amount / n + case when i <= p_amount % n then 1 else 0 end order by i)
      into s from generate_series(1, n) i;
  end if;
  if cardinality(s) <> n or exists(select 1 from unnest(s) x where x < 0)
      or (select sum(x) from unnest(s) x) is distinct from p_amount then
    raise exception 'shares must equal total';
  end if;
  insert into public.expenses(household_id, paid_by, amount_cents, description, spent_on)
    values (h, p_payer, p_amount, p_desc, p_date) returning id into e;
  insert into public.expense_shares(expense_id, household_id, member_id, share_cents)
    select e, h, u.m, u.c from unnest(p_members, s) as u(m, c);
  return e;
end $$;

create or replace function public.add_settlement(h uuid, p_from uuid, p_to uuid, p_amount int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  perform public.require_member(h);
  if p_amount < 1 or p_amount > 10000000 or p_from = p_to then
    raise exception 'invalid settlement';
  end if;
  if not exists(select 1 from public.members
      where id = p_from and household_id = h and left_at is null)
     or not exists(select 1 from public.members
      where id = p_to and household_id = h and left_at is null) then
    raise exception 'bad member';
  end if;
  insert into public.settlements(household_id, from_member, to_member, amount_cents)
    values (h, p_from, p_to, p_amount) returning id into s;
  return s;
end $$;

create or replace function public.add_recurring_expense(h uuid, p_payer uuid, p_amount int,
  p_desc text, p_day int, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  perform public.require_member(h);
  if p_amount < 1 or p_amount > 10000000 or p_day < 1 or p_day > 28
      or cardinality(p_members) < 1 or cardinality(p_members) > 12 then
    raise exception 'invalid recurring expense';
  end if;
  if not exists(select 1 from public.members
      where id = p_payer and household_id = h and left_at is null)
     or exists(select 1 from unnest(p_members) m
      where not exists(select 1 from public.members
        where id = m and household_id = h and left_at is null)) then
    raise exception 'bad member';
  end if;
  insert into public.recurring_expenses(
    household_id, paid_by, amount_cents, description, day_of_month, member_ids
  ) values (h, p_payer, p_amount, p_desc, p_day, p_members) returning id into r;
  return r;
end $$;

create or replace function public.void_recurring_expense(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.recurring_expenses where id = p_id;
  perform public.require_member(h);
  update public.recurring_expenses set active = false where id = p_id;
end $$;

grant execute on function public.add_recurring_expense(uuid,uuid,int,text,int,uuid[]),
  public.void_recurring_expense(uuid) to authenticated;

-- Recurring rules are changed only through the guarded functions.
revoke insert, update, delete on public.recurring_expenses from authenticated;
drop policy if exists house on public.recurring_expenses;
grant select on public.recurring_expenses to authenticated;
create policy read on public.recurring_expenses for select to authenticated
  using (public.is_member(household_id));
