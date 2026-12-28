create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  notify_chores boolean not null default true,
  notify_supplies boolean not null default true,
  quiet_start time not null default '22:00',
  quiet_end time not null default '08:00'
);
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  timezone text not null default 'America/Regina',
  rules text not null default '' check (length(rules) <= 5000)
);
create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  user_id uuid references auth.users on delete set null,
  display_name text not null check (length(display_name) between 1 and 40),
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (id, household_id),
  unique (household_id, user_id)
);
create table public.invites (
  code text primary key,
  household_id uuid not null references public.households on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  revoked boolean not null default false
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  paid_by uuid not null,
  amount_cents int not null check (amount_cents between 1 and 10000000),
  description text not null check (length(description) between 1 and 100),
  spent_on date not null default current_date,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  unique (id, household_id),
  foreign key (paid_by, household_id) references public.members (id, household_id)
);
create table public.expense_shares (
  expense_id uuid not null,
  household_id uuid not null,
  member_id uuid not null,
  share_cents int not null check (share_cents >= 0),
  primary key (expense_id, member_id),
  foreign key (expense_id, household_id) references public.expenses (id, household_id) on delete cascade,
  foreign key (member_id, household_id) references public.members (id, household_id)
);
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  from_member uuid not null,
  to_member uuid not null check (to_member <> from_member),
  amount_cents int not null check (amount_cents between 1 and 10000000),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  foreign key (from_member, household_id) references public.members (id, household_id),
  foreign key (to_member, household_id) references public.members (id, household_id)
);
create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  paid_by uuid not null,
  amount_cents int not null check (amount_cents between 1 and 10000000),
  description text not null check (length(description) between 1 and 100),
  day_of_month int not null check (day_of_month between 1 and 28),
  member_ids uuid[] not null check (cardinality(member_ids) between 1 and 12),
  active boolean not null default true,
  last_run date,
  foreign key (paid_by, household_id) references public.members (id, household_id)
);
create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  title text not null check (length(title) between 1 and 80),
  every_days int check (every_days between 1 and 365),  -- null means one-time
  rotation uuid[] not null check (cardinality(rotation) between 1 and 12),
  unique (id, household_id)
);
create table public.chore_turns (
  id uuid primary key default gen_random_uuid(),
  chore_id uuid not null,
  household_id uuid not null,
  member_id uuid not null,
  due_on date not null,
  done_at timestamptz,
  previous_id uuid references public.chore_turns on delete set null,
  reminded_on date,
  foreign key (chore_id, household_id) references public.chores (id, household_id) on delete cascade,
  foreign key (member_id, household_id) references public.members (id, household_id)
);
create unique index one_open_turn on public.chore_turns (chore_id) where done_at is null;
create table public.away_periods (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  member_id uuid not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  foreign key (member_id, household_id) references public.members (id, household_id) on delete cascade
);
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null check (length(name) between 1 and 80),
  bought_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.supplies (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null check (length(name) between 1 and 60),
  is_low boolean not null default false,
  turn_index int not null default 0,  -- whose turn: active members in join order
  reminded_on date
);
create table public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users on delete cascade
);
create table public.push_receipts (  -- delivery checks, server only
  id text primary key,
  token text not null,
  created_at timestamptz not null default now()
);

-- Helpers
create function public.is_member(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.members
    where household_id = h and user_id = auth.uid() and left_at is null)
$$;
create function public.require_member(h uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not public.is_member(h) then raise exception 'not a member'; end if;
end $$;
create function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id) values (new.id); return new; end $$;
create trigger on_user_created after insert on auth.users
  for each row execute function public.new_profile();

-- Households
create function public.create_household(p_name text, p_display text, p_tz text default 'America/Regina')
returns uuid language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'bad time zone'; end if;
  insert into public.households(name, timezone) values (p_name, p_tz) returning id into h;
  insert into public.members(household_id, user_id, display_name, role)
    values (h, auth.uid(), p_display, 'owner');
  return h;
end $$;
create function public.create_invite(h uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text := replace(gen_random_uuid()::text, '-', '');
begin
  perform public.require_member(h);
  insert into public.invites(code, household_id) values (c, h);
  return c;
end $$;
create function public.join_household(p_code text, p_display text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select household_id into h from public.invites
    where code = p_code and not revoked and expires_at > now();
  if h is null then raise exception 'invite invalid or expired'; end if;
  perform 1 from public.households where id = h for update;
  if public.is_member(h) then return h; end if;
  if (select count(*) from public.members where household_id = h and left_at is null) >= 12 then
    raise exception 'household is full'; end if;
  insert into public.members(household_id, user_id, display_name)
    values (h, auth.uid(), p_display)
    on conflict (household_id, user_id)
    do update set left_at = null, role = 'member', display_name = excluded.display_name;
  return h;
end $$;
create function public.revoke_invites(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.members where household_id = h
      and user_id = auth.uid() and role = 'owner' and left_at is null) then
    raise exception 'owner only'; end if;
  update public.invites set revoked = true where household_id = h;
end $$;

-- Chore rotation: next person after "after_id" who is active and not away
create function public.next_assignee(c uuid, after_id uuid, d date) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare r uuid[]; n int; start int; m uuid; fallback uuid;
begin
  select rotation into r from public.chores where id = c;
  n := cardinality(r); start := coalesce(array_position(r, after_id), 0);
  for i in 0 .. n - 1 loop
    m := r[((start + i) % n) + 1];
    if exists(select 1 from public.members where id = m and left_at is null) then
      fallback := coalesce(fallback, m);
      if not exists(select 1 from public.away_periods
          where member_id = m and d between starts_on and ends_on) then return m; end if;
    end if;
  end loop;
  return fallback;
end $$;
create function public.reassign_open_turns(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t record; m uuid;
begin
  for t in select ct.* from public.chore_turns ct
      join public.members mm on mm.id = ct.member_id
      where ct.household_id = h and ct.done_at is null and (mm.left_at is not null or exists(
        select 1 from public.away_periods a
        where a.member_id = ct.member_id and ct.due_on between a.starts_on and a.ends_on)) loop
    m := public.next_assignee(t.chore_id, t.member_id, t.due_on);
    if m is null then select id into m from public.members
      where household_id = h and left_at is null order by joined_at limit 1; end if;
    if m is not null then
      update public.chore_turns set member_id = m, reminded_on = null where id = t.id; end if;
  end loop;
end $$;
create function public.create_chore(h uuid, p_title text, p_every int, p_rotation uuid[], p_due date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  perform public.require_member(h);
  if (select count(*) from public.members where household_id = h and left_at is null
      and id = any(p_rotation)) <> cardinality(p_rotation) then
    raise exception 'bad rotation'; end if;
  insert into public.chores(household_id, title, every_days, rotation)
    values (h, p_title, p_every, p_rotation) returning id into c;
  insert into public.chore_turns(chore_id, household_id, member_id, due_on)
    values (c, h, public.next_assignee(c, null, p_due), p_due);
  return c;
end $$;
create function public.complete_turn(p_turn uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.chore_turns; every int; tz text; d date;
begin
  select * into t from public.chore_turns where id = p_turn for update;
  if t.id is null then raise exception 'not found'; end if;
  perform public.require_member(t.household_id);
  if t.done_at is not null then return; end if;
  update public.chore_turns set done_at = now() where id = t.id;
  select every_days into every from public.chores where id = t.chore_id;
  if every is null then return; end if;
  select timezone into tz from public.households where id = t.household_id;
  d := greatest(t.due_on + every, (now() at time zone tz)::date + 1);
  insert into public.chore_turns(chore_id, household_id, member_id, due_on, previous_id)
    values (t.chore_id, t.household_id,
      coalesce(public.next_assignee(t.chore_id, t.member_id, d),
        (select id from public.members where household_id = t.household_id
          and user_id = auth.uid() and left_at is null)), d, t.id);
end $$;
create function public.undo_turn(p_turn uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.chore_turns where id = p_turn and done_at is not null;
  perform public.require_member(h);
  if exists(select 1 from public.chore_turns where previous_id = p_turn and done_at is not null) then
    raise exception 'a later turn is already done'; end if;
  delete from public.chore_turns where previous_id = p_turn;
  update public.chore_turns set done_at = null where id = p_turn;
  perform public.reassign_open_turns(h);
end $$;
create function public.set_away(h uuid, p_from date, p_to date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(h);
  insert into public.away_periods(household_id, member_id, starts_on, ends_on)
    select h, id, p_from, p_to from public.members
    where household_id = h and user_id = auth.uid();
  perform public.reassign_open_turns(h);
end $$;

-- Money
create function public.insert_expense(h uuid, p_payer uuid, p_amount int, p_desc text,
  p_date date, p_members uuid[], p_shares int[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e uuid; n int := cardinality(p_members); s int[] := p_shares;
begin
  if n is null or n < 1 or p_amount < 1 then raise exception 'invalid expense'; end if;
  if s is null then
    select array_agg(p_amount / n + case when i <= p_amount % n then 1 else 0 end order by i)
      into s from generate_series(1, n) i;
  end if;
  if cardinality(s) <> n or (select sum(x) from unnest(s) x) is distinct from p_amount then
    raise exception 'shares must equal total'; end if;
  insert into public.expenses(household_id, paid_by, amount_cents, description, spent_on)
    values (h, p_payer, p_amount, p_desc, p_date) returning id into e;
  insert into public.expense_shares(expense_id, household_id, member_id, share_cents)
    select e, h, u.m, u.c from unnest(p_members, s) as u(m, c);
  return e;
end $$;
create function public.add_expense(h uuid, p_payer uuid, p_amount int, p_desc text,
  p_date date, p_members uuid[], p_shares int[] default null, p_replaces uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(h);
  if p_replaces is not null then
    update public.expenses set voided_at = now()
      where id = p_replaces and household_id = h and voided_at is null;
    if not found then raise exception 'expense already changed'; end if;
  end if;
  return public.insert_expense(h, p_payer, p_amount, p_desc, p_date, p_members, p_shares);
end $$;
create function public.void_expense(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.expenses where id = p_id;
  perform public.require_member(h);
  update public.expenses set voided_at = coalesce(voided_at, now()) where id = p_id;
end $$;
create function public.add_settlement(h uuid, p_from uuid, p_to uuid, p_amount int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  perform public.require_member(h);
  insert into public.settlements(household_id, from_member, to_member, amount_cents)
    values (h, p_from, p_to, p_amount) returning id into s;
  return s;
end $$;
create function public.void_settlement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.settlements where id = p_id;
  perform public.require_member(h);
  update public.settlements set voided_at = coalesce(voided_at, now()) where id = p_id;
end $$;
create function public.run_recurring() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; today date;
begin
  for r in select x.*, hh.timezone from public.recurring_expenses x
      join public.households hh on hh.id = x.household_id where x.active for update of x loop
    today := (now() at time zone r.timezone)::date;
    if extract(day from today) >= r.day_of_month and
       (r.last_run is null or date_trunc('month', r.last_run) < date_trunc('month', today)) then
      -- a member who left pauses the rule for review
      if exists(select 1 from public.members where id = any(r.member_ids || r.paid_by)
          and left_at is not null) then
        update public.recurring_expenses set active = false where id = r.id;
      else
        begin
          perform public.insert_expense(r.household_id, r.paid_by, r.amount_cents,
            r.description, today, r.member_ids, null);
          update public.recurring_expenses set last_run = today where id = r.id;
        exception when others then  -- one bad rule must not stop the others
          update public.recurring_expenses set active = false where id = r.id;
        end;
      end if;
    end if;
  end loop;
end $$;

-- Leaving, removal, supplies, account deletion
create function public.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.members;
begin
  select * into t from public.members where id = p_member and left_at is null;
  if t.id is null then raise exception 'not found'; end if;
  perform public.require_member(t.household_id);
  if t.user_id is distinct from auth.uid() and not exists(select 1 from public.members
      where household_id = t.household_id and user_id = auth.uid()
      and role = 'owner' and left_at is null) then raise exception 'owner only'; end if;
  update public.members set left_at = now(), role = 'member' where id = p_member;
  if t.role = 'owner' then
    update public.members set role = 'owner' where id = (select id from public.members
      where household_id = t.household_id and left_at is null order by joined_at limit 1);
  end if;
  update public.invites set revoked = true where household_id = t.household_id;
  perform public.reassign_open_turns(t.household_id);
  -- the last person leaving deletes the household and its records
  if not exists(select 1 from public.members
      where household_id = t.household_id and left_at is null) then
    -- delete records that point at members first, then the household
    delete from public.expenses where household_id = t.household_id;
    delete from public.settlements where household_id = t.household_id;
    delete from public.recurring_expenses where household_id = t.household_id;
    delete from public.chores where household_id = t.household_id;
    delete from public.households where id = t.household_id;
  end if;
end $$;
create function public.buy_supply(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.supplies where id = p_id;
  perform public.require_member(h);
  update public.supplies set is_low = false, turn_index = turn_index + 1, reminded_on = null
    where id = p_id and is_low;
end $$;
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  for m in select id from public.members where user_id = auth.uid() and left_at is null loop
    perform public.remove_member(m.id);
  end loop;
  update public.members set display_name = 'Former member' where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

-- A shared phone moves its token to whoever is signed in now
create function public.register_push_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  insert into public.push_tokens(token, user_id) values (p_token, auth.uid())
    on conflict (token) do update set user_id = excluded.user_id;
end $$;

create view public.balances with (security_invoker = true) as
select m.household_id, m.id as member_id,
  (coalesce((select sum(amount_cents) from public.expenses e where e.paid_by = m.id and voided_at is null),0)
 - coalesce((select sum(s.share_cents) from public.expense_shares s join public.expenses e on e.id = s.expense_id
     where s.member_id = m.id and e.voided_at is null),0)
 + coalesce((select sum(amount_cents) from public.settlements where from_member = m.id and voided_at is null),0)
 - coalesce((select sum(amount_cents) from public.settlements where to_member = m.id and voided_at is null),0)
  )::bigint as net_cents   -- positive: is owed; negative: owes
from public.members m;

-- Permissions
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;
alter table public.recurring_expenses enable row level security;
alter table public.chores enable row level security;
alter table public.chore_turns enable row level security;
alter table public.away_periods enable row level security;
alter table public.shopping_items enable row level security;
alter table public.supplies enable row level security;
alter table public.push_tokens enable row level security;
alter table public.push_receipts enable row level security;

grant select, update on public.profiles to authenticated;
create policy own on public.profiles to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant select, update (name, rules) on public.households to authenticated;
create policy read on public.households for select to authenticated using (public.is_member(id));
create policy edit on public.households for update to authenticated
  using (public.is_member(id)) with check (public.is_member(id));
grant select on public.members, public.expenses, public.expense_shares, public.settlements,
  public.chores, public.chore_turns, public.away_periods, public.balances to authenticated;
create policy read on public.members for select to authenticated using (public.is_member(household_id));
create policy read on public.expenses for select to authenticated using (public.is_member(household_id));
create policy read on public.expense_shares for select to authenticated using (public.is_member(household_id));
create policy read on public.settlements for select to authenticated using (public.is_member(household_id));
create policy read on public.chores for select to authenticated using (public.is_member(household_id));
create policy read on public.chore_turns for select to authenticated using (public.is_member(household_id));
create policy read on public.away_periods for select to authenticated using (public.is_member(household_id));
grant delete on public.chores, public.away_periods to authenticated;
create policy remove on public.chores for delete to authenticated using (public.is_member(household_id));
create policy remove on public.away_periods for delete to authenticated using (public.is_member(household_id));
grant select, insert, update, delete on public.shopping_items, public.supplies,
  public.recurring_expenses to authenticated;
grant select, delete on public.push_tokens to authenticated;
create policy house on public.shopping_items to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy house on public.supplies to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy house on public.recurring_expenses to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy own on public.push_tokens to authenticated using (user_id = auth.uid());

grant execute on function public.is_member(uuid), public.require_member(uuid),
  public.create_household(text,text,text), public.create_invite(uuid),
  public.join_household(text,text), public.revoke_invites(uuid),
  public.create_chore(uuid,text,int,uuid[],date), public.complete_turn(uuid),
  public.undo_turn(uuid), public.set_away(uuid,date,date),
  public.add_expense(uuid,uuid,int,text,date,uuid[],int[],uuid), public.void_expense(uuid),
  public.add_settlement(uuid,uuid,uuid,int), public.void_settlement(uuid),
  public.remove_member(uuid), public.buy_supply(uuid), public.delete_account(),
  public.register_push_token(text)
  to authenticated;

-- Server-side access for the reminder function
grant select, insert, update, delete on all tables in schema public to service_role;

alter publication supabase_realtime add table public.expenses, public.settlements,
  public.chore_turns, public.shopping_items, public.supplies, public.members;
