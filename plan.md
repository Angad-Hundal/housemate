# Housemate: Complete Implementation Plan

Version 2.0 (native mobile) · December 21, 2026 · Self-contained: no other document or chat is needed.

## 1. Product definition

**Housemate** is a shared-living app for splitting costs, rotating chores, keeping a shopping list and tracking household supplies.

- **Audience:** students and young renters in Canada, aged 18+, in households of 2 to 12.
- **Problem:** money, chores and supplies are scattered across group chats and memory, which causes arguments.
- **Promise:** shared living that feels fair, with little effort from the least enthusiastic housemate.
- **Market:** Flatastic, hausync, OurFlat, FlatFlow and RoomSync already exist. Housemate competes on a narrow audience, a fast and free experience, and clear fairness without rankings.
- **Success target:** at week 4 of beta, at least half of test households have 2 or more members active.

### In version 1
Android and iPhone apps, Google and Apple sign-in, households, invite links, expenses, balances, settlements, monthly recurring costs, rotating chores, away periods, shopping list, supplies, house rules, push reminders, light/dark/system theme, account deletion, data export.

### Not in version 1
Moving real money, receipt photos or scanning, AI features, chat, polls, anonymous nudges, parking schedules, currencies other than CAD, languages other than English, a full web app, tablet-specific layouts, paid tiers.

## 2. Fixed decisions

| Topic | Decision |
| --- | --- |
| Platform | Native app for Android (Google Play) and iPhone (App Store) |
| Framework | React Native with Expo (latest stable SDK at project start), TypeScript strict |
| Libraries | Expo Router, TanStack Query, React Hook Form, Zod, React Native StyleSheet |
| Testing builds | Expo **development builds**; Expo Go is not used |
| Store builds | EAS Build and EAS Submit (no Mac required) |
| Backend | Supabase free plan: PostgreSQL, Auth, Realtime, Edge Functions, Cron, Vault |
| Region | Supabase Canada (Central) |
| Sign-in | iPhone: Apple and Google. Android: Google |
| Notifications | Expo Notifications and the Expo Push Service |
| Website | Small static site on Cloudflare Pages with a custom domain: join, privacy, terms, support, account deletion |
| Tests | Jest with React Native Testing Library, Maestro end-to-end, SQL permission tests |
| CI | GitHub Actions, private repository |
| Monitoring | Sentry (`@sentry/react-native`) free plan, personal data scrubbed |
| Analytics | SQL queries on app tables; no third-party analytics |
| Money / time | Integer cents, CAD; household time zone, default `America/Regina` |

**Costs:** Apple Developer Program about US$99/year; Google Play registration US$25 once; a domain (roughly US$10 to 20/year). Supabase, EAS, Sentry and Cloudflare start on free plans, which have limits that can change. Supabase free allows 500 MB of database and can pause low-activity projects after 7 days: check weekly, and upgrade to Pro (US$25/month) at 70% of a limit or if a pause affects users.

**Accepted limitation:** someone who signed up with Apple on iPhone cannot sign in with Apple on Android in version 1. The sign-in screen says so.

## 3. Roles and rules

- **Owner:** all member actions, plus rename household, remove members, revoke invites.
- **Member:** add and edit household records, invite others, leave.
- A person may belong to several households and switches between them in **House**.
- Invite codes expire after 7 days and can be revoked.
- Leaving keeps financial history. The former member's balance stays visible and can be settled.
- If the owner leaves, the longest-standing active member becomes owner.
- Expenses are never overwritten. Editing voids the old record and creates a new one.
- Settlements only record that money changed hands outside the app.
- Deleting an account removes sign-in data and replaces the person's name with "Former member".

## 4. Screens and wireframes

Five tabs in order: Home, Money, Chores, Shopping, House. All names and amounts are samples.

```
SIGN IN                  YOUR HOUSE               INVITE
+--------------------+   +--------------------+   +--------------------+
| Housemate          |   | Your house         |   | Maple House ready  |
| Shared living,     |   | [ Create a house ] |   | [link]             |
| made fair          |   |        or          |   | [ Share link     ] |
| [Continue w/Apple ]|   | [ Invite code    ] |   | [ Copy code      ] |
| [Continue w/Google]|   | [ Join house     ] |   | [ Skip           ] |
+--------------------+   +--------------------+   +--------------------+

HOME                     MONEY                    ADD EXPENSE
+--------------------+   +--------------------+   +--------------------+
| Needs you today    |   | Balances           |   | Amount  $60.00     |
| [Recycling: today] |   | You owe Alex $24.50|   | For     Supplies   |
| [You owe $24.50  ] |   | Priya owes Alex $30|   | Paid by You        |
| [Dish soap low   ] |   | [ Settle up ]      |   | Split  Equal |Exact|
|                    |   | Recent: Internet.. |   |        |Percent    |
| [ + Quick add ]    |   | [ + Add expense ]  |   | [ Save ]           |
| H  M  C  S  House  |   | H  M  C  S  House  |   +--------------------+
+--------------------+   +--------------------+

SETTLE UP                CHORES                   SHOPPING
+--------------------+   +--------------------+   +--------------------+
| You -> Alex        |   | This week          |   | [ ] Milk           |
| Amount  $24.50     |   | ( ) Recycling  You |   | [ ] Dish soap  low |
| Paid outside app   |   | (x) Kitchen   Alex |   | [x] Toilet paper   |
| [ Record payment ] |   | ( ) Walkway  Priya |   | Add cost?  [Yes]   |
|                    |   | [ + Add chore ]    |   | [ + Add item ]     |
+--------------------+   +--------------------+   +--------------------+

HOUSE                    SETTINGS
+--------------------+   +-----------------------------+
| Maple House        |   | Appearance                  |
| Members (3)        |   | (o) System ( ) Light ( ) Dark|
| House rules        |   | Notifications               |
| Supplies           |   |  Chores [on]                |
| Away dates         |   |  Supplies [on]              |
| [ Invite ]         |   |  Quiet 22:00 to 08:00       |
| Settings           |   | Export data · Sign out      |
+--------------------+   | Delete account              |
                         +-----------------------------+
```

| Screen | Behaviour | Empty state |
| --- | --- | --- |
| Home | Due or overdue chores, your balance, low supplies | "You're all caught up" |
| Money | Tap a balance for history; edit or void entries; manage monthly costs | "Add your first shared cost" |
| Add expense | Defaults: you paid, equal split, today | Save disabled until valid |
| Chores | One tap completes; Undo available | "Create your first rotation" |
| Shopping | Ticking offers to create an expense | "Nothing to buy" |
| House | Members, rules, supplies, away dates, household switcher | Prompt to invite |

Every screen also has loading, offline and error states with a Retry button.

## 5. Visual design and themes

Users choose **System** (default), **Light** or **Dark** in Settings. The choice applies at once, is saved on the device and in the profile, and System follows the device live.

| Token | Light | Dark |
| --- | --- | --- |
| `--bg` | #FFFFFF | #111315 |
| `--surface` | #F4F5F7 | #1C1F23 |
| `--text` | #17191C | #F2F3F5 |
| `--muted` | #555D66 | #AAB2BC |
| `--border` | #D5D9DE | #353A41 |
| `--accent` | #0B6E5F | #4FD1B5 |
| `--on-accent` | #FFFFFF | #08211C |
| `--danger` | #B3261E | #FF8A80 |

Define tokens once and read them through a hook. Store the choice with AsyncStorage and in `profiles.theme`.

```ts
// src/theme.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const palettes = {
  light: { bg: '#FFFFFF', surface: '#F4F5F7', text: '#17191C', muted: '#555D66',
    border: '#D5D9DE', accent: '#0B6E5F', onAccent: '#FFFFFF', danger: '#B3261E' },
  dark: { bg: '#111315', surface: '#1C1F23', text: '#F2F3F5', muted: '#AAB2BC',
    border: '#353A41', accent: '#4FD1B5', onAccent: '#08211C', danger: '#FF8A80' },
};
export type Choice = 'system' | 'light' | 'dark';
const Ctx = createContext({ colors: palettes.light, dark: false,
  choice: 'system' as Choice, setChoice: (_: Choice) => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const device = useColorScheme();
  const [choice, set] = useState<Choice>('system');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('theme')
      .then(v => { if (v) set(v as Choice); })
      .finally(() => setReady(true));
  }, []);
  const dark = choice === 'dark' || (choice === 'system' && device === 'dark');
  const setChoice = (c: Choice) => { set(c); AsyncStorage.setItem('theme', c); };
  if (!ready) return null; // the splash screen stays visible
  return (
    <Ctx.Provider value={{ colors: dark ? palettes.dark : palettes.light, dark, choice, setChoice }}>
      {children}
    </Ctx.Provider>
  );
}
export const useTheme = () => useContext(Ctx);
```

Set `"userInterfaceStyle": "automatic"` in the app config, match the status bar and navigation theme to `dark`, and provide light and dark splash screens.

Accessibility: 48 dp tap targets, support system text scaling, screen-reader labels on every control, WCAG AA contrast, never colour alone for status.

## 6. Architecture

```
Expo app --> Supabase Auth (Apple, Google)
         --> Database API (row-level security + SQL functions)
         <-- Realtime (refresh lists)
Cron --> SQL function: monthly costs
Cron --> Edge Function "reminders" --> Expo Push --> APNs / FCM --> phone
Website --> join links, privacy, terms, support
```

```
housemate/
  app/            (Expo Router screens)
  src/{components,features,lib,theme.tsx}
  supabase/migrations/{0001_init.sql,0002_cron.sql}
  supabase/functions/{reminders,delete-account}/index.ts
  supabase/tests/
  site/           (static website, .well-known files)
  .maestro/
  app.config.ts
  eas.json
  .github/workflows/{ci.yml,backup.yml}
```

## 7. Database: `supabase/migrations/0001_init.sql`

Money, membership and chore changes go through functions, so clients cannot bypass the rules.

```sql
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
```

## 8. Scheduled jobs and reminders

`supabase/migrations/0002_cron.sql` (first store `project_url` and `cron_secret` in Supabase Vault):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('monthly-costs', '0 * * * *', 'select public.run_recurring()');
select cron.schedule('reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url')
           || '/functions/v1/reminders',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='cron_secret')))
$job$);
```

`supabase/functions/reminders/index.ts`:

```ts
import { createClient } from 'npm:@supabase/supabase-js@2';
const env = (k: string) => Deno.env.get(k)!;
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
const expo = async (path: string, body: unknown) => {
  const r = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json',
      authorization: `Bearer ${env('EXPO_ACCESS_TOKEN')}` },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Expo ${r.status}`);
  return (await r.json()).data;
};

async function checkReceipts() {
  const before = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: rows } = await db.from('push_receipts').select('*').lt('created_at', before).limit(300);
  if (!rows?.length) return;
  const receipts = await expo('getReceipts', { ids: rows.map(r => r.id) });
  for (const row of rows) {
    const result = receipts[row.id];
    if (result?.details?.error === 'DeviceNotRegistered')
      await db.from('push_tokens').delete().eq('token', row.token);
    if (result || Date.now() - Date.parse(row.created_at) > 86_400_000)
      await db.from('push_receipts').delete().eq('id', row.id);
  }
}

const local = (tz: string) => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t: string) => p.find(x => x.type === t)!.value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}:00` };
};
const quiet = (t: string, a: string, b: string) => a <= b ? t >= a && t < b : t >= a || t < b;

async function send(memberId: string, pref: 'notify_chores' | 'notify_supplies',
                    tz: string, body: string) {
  const { data: m } = await db.from('members').select('user_id')
    .eq('id', memberId).is('left_at', null).maybeSingle();
  if (!m?.user_id) return false;
  const { data: p } = await db.from('profiles').select('*').eq('id', m.user_id).single();
  if (!p?.[pref] || quiet(local(tz).time, p.quiet_start, p.quiet_end)) return false;
  const { data: tokens } = await db.from('push_tokens').select('token').eq('user_id', m.user_id);
  let sent = false;
  for (const { token } of tokens ?? []) {
    const ticket = await expo('send',
      { to: token, title: 'Housemate', body, sound: 'default', channelId: 'reminders' });
    if (ticket.status === 'ok') {
      sent = true;
      await db.from('push_receipts').insert({ id: ticket.id, token });
    } else if (ticket.details?.error === 'DeviceNotRegistered') {
      await db.from('push_tokens').delete().eq('token', token);
    }
  }
  return sent;
}

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET'))
    return new Response('forbidden', { status: 403 });
  await checkReceipts();
  const { data: houses, error } = await db.from('households').select('id,timezone');
  if (error) return new Response(error.message, { status: 500 });
  for (const h of houses) {
    const today = local(h.timezone).date;
    const { data: turns } = await db.from('chore_turns').select('id,member_id,reminded_on,chores(title)')
      .eq('household_id', h.id).is('done_at', null).lte('due_on', today);
    for (const t of turns ?? []) {
      if (t.reminded_on === today) continue;
      const title = (t.chores as unknown as { title: string }).title;
      if (await send(t.member_id, 'notify_chores', h.timezone, `Your turn: ${title}`))
        await db.from('chore_turns').update({ reminded_on: today }).eq('id', t.id);
    }
    const { data: low } = await db.from('supplies').select('*')
      .eq('household_id', h.id).eq('is_low', true).is('reminded_on', null);
    const { data: people } = await db.from('members').select('id')
      .eq('household_id', h.id).is('left_at', null).order('joined_at');
    for (const s of low ?? []) {
      if (!people?.length) break;
      const who = people[s.turn_index % people.length].id;
      if (await send(who, 'notify_supplies', h.timezone, `Running low: ${s.name}. Your turn to buy.`))
        await db.from('supplies').update({ reminded_on: today }).eq('id', s.id);
    }
  }
  return new Response('ok');
});
```

Deploy with JWT verification off, since the function checks its own secret:
`supabase functions deploy reminders --no-verify-jwt`

## 9. App implementation

**Screens (`app/`):** `sign-in`, `start`, `join`, tabs `index` (Home), `money`, `chores`, `shopping`, `house`, plus `money/new`, `money/settle`, `settings`.

**Sign-in**
- Apple (iOS): `expo-apple-authentication`, then `supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce })`. Send the SHA-256 hash of a random nonce to Apple and the raw nonce to Supabase.
- Google: `@react-native-google-signin/google-signin`, then `signInWithIdToken({ provider: 'google', token })`. Create Web, iOS and Android OAuth client IDs, register the SHA-1 fingerprints for development and Play signing, and enable **Skip nonce check** for Google in Supabase (needed by this library on iOS).
- Persist the session with AsyncStorage (`persistSession: true`, `detectSessionInUrl: false`) and refresh tokens only while the app is active.

**Invite links:** `https://DOMAIN/join?code=<code>`. Configure iOS `associatedDomains` and Android `intentFilters` with `autoVerify`. Host `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`. Without the app, the web page shows both store buttons and the code. Keep a pending code until sign-in finishes, then call `join_household`.

**Data:** query keys are `[table, householdId]`. Invalidate after changes and on Realtime events. Refetch when the app returns to the foreground. Clear cached data on sign-out and account deletion.

**Offline:** persist the last loaded lists with TanStack Query and AsyncStorage. Version 1 is read-only offline: disable save buttons and show "You're offline".

**Money rules**
- Parse input as text into cents; never use floating-point arithmetic for totals.
- Equal split: leftover cents go to the first selected people (done by the database).
- Exact split: amounts add to the total.
- Percent split: percentages total 100; floor each share, then give leftover cents to the largest remainders.
- Balance = paid − own shares + settlements sent − settlements received.

```ts
type B = { member_id: string; net_cents: number };
export function suggestPayments(balances: B[]) {
  const owe = balances.filter(b => b.net_cents < 0).map(b => ({ ...b, left: -b.net_cents }));
  const due = balances.filter(b => b.net_cents > 0).map(b => ({ ...b, left: b.net_cents }));
  const out: { from: string; to: string; cents: number }[] = [];
  let i = 0, j = 0;
  while (i < owe.length && j < due.length) {
    const cents = Math.min(owe[i].left, due[j].left);
    out.push({ from: owe[i].member_id, to: due[j].member_id, cents });
    owe[i].left -= cents; due[j].left -= cents;
    if (!owe[i].left) i++;
    if (!due[j].left) j++;
  }
  return out;
}
```

**Chores:** one open turn per chore. Completing it creates the next, skipping away and departed people. To change a chore, delete and recreate it.

**Supplies:** buying responsibility moves through active members in join order.

**Shopping:** ticking sets `bought_at`, then offers "Add cost?" with the name filled in.

**Export:** write the household data to a JSON file and open the share sheet (`expo-file-system`, `expo-sharing`).

**Push**
- Ask only after the user taps "Turn on reminders". On Android, create the `reminders` channel before requesting permission.
- Get the token with `getExpoPushTokenAsync({ projectId })` and call `register_push_token`. Delete the token row on sign-out.
- Tapping a notification opens Home.
- Test on real phones. Configure the APNs key and FCM v1 credentials in EAS.

**Account deletion**
- Settings asks for confirmation. Apple users on iOS first sign in with Apple again to get a fresh authorization code.
- The app calls the `delete-account` Edge Function with the user's session. For Apple accounts it exchanges the code at `https://appleid.apple.com/auth/token`, revokes the refresh token at `https://appleid.apple.com/auth/revoke`, then calls `delete_account()` as that user. Both Apple calls use an ES256 client secret signed with the Sign in with Apple key.
- If revocation fails, show an error and delete nothing. An Apple user on a device without Apple sign-in is told to use an iPhone or the web deletion request.

```ts
// supabase/functions/delete-account/index.ts
import { createClient } from 'npm:@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'npm:jose@5';
const env = (k: string) => Deno.env.get(k)!;

async function revokeApple(code: string, appleUserId: string) {
  const key = await importPKCS8(env('APPLE_PRIVATE_KEY'), 'ES256');
  const secret = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: env('APPLE_KEY_ID') })
    .setIssuer(env('APPLE_TEAM_ID')).setSubject(env('APPLE_BUNDLE_ID'))
    .setAudience('https://appleid.apple.com').setIssuedAt().setExpirationTime('5m').sign(key);
  const post = (path: string, extra: Record<string, string>) =>
    fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: env('APPLE_BUNDLE_ID'), client_secret: secret, ...extra }),
    });
  const res = await post('token', { grant_type: 'authorization_code', code });
  if (!res.ok) throw new Error('apple token exchange failed');
  const { refresh_token, id_token } = await res.json();
  // the code must belong to the account being deleted (token came directly from Apple)
  const part = id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  if (JSON.parse(atob(part)).sub !== appleUserId) throw new Error('wrong Apple account');
  const done = await post('revoke', { token: refresh_token, token_type_hint: 'refresh_token' });
  if (!done.ok) throw new Error('apple revoke failed');
}

Deno.serve(async req => {
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'),
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return new Response('unauthorized', { status: 401 });
  try {
    const apple = user.identities?.find(i => i.provider === 'apple');
    if (apple) {
      const { appleCode } = await req.json();
      if (!appleCode) return new Response('apple sign-in required', { status: 400 });
      await revokeApple(appleCode, apple.identity_data?.sub);
    }
    const { error } = await db.rpc('delete_account');
    if (error) throw error;
    return new Response('ok');
  } catch {
    return new Response('deletion failed', { status: 500 });
  }
});
```

**Web deletion requests (required for Google Play):** the deletion page asks the person to email support from their sign-in address. After confirming ownership, run in the Supabase SQL editor, then tell Apple users to remove Housemate under their Apple Account's sign-in settings:

```sql
begin;
select set_config('request.jwt.claim.sub', '<user uuid>', true);
select public.delete_account();
commit;
```

## 10. Security, privacy and operations

- Row-level security on every table; the service key exists only in the Edge Function.
- Public app variables: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SENTRY_DSN`, Google client IDs.
- Function secrets: `CRON_SECRET`, `EXPO_ACCESS_TOKEN` (turn on enhanced push security), `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_BUNDLE_ID`, `APPLE_PRIVATE_KEY`.
- Sentry: no names, emails, amounts, descriptions or invite codes.
- Privacy page states: data collected, purpose, providers (Supabase, Cloudflare, Apple, Google, Expo, Sentry), that some processing may occur outside Canada, export, deletion, backup retention of 28 days, and a support contact.
- Terms state: age 18+, the app records debts but moves no money, and users are responsible for accuracy.
- Backups: weekly GitHub Actions `pg_dump` (session pooler connection string), encrypted with `gpg`, kept 28 days in a private repository. Test a restore before launch and quarterly.
- After restoring a backup, reapply account deletions made since it was taken.
- Store forms: complete Apple's privacy details and Google's Data safety form to match the privacy page; set age ratings and provide reviewers with notes on how to create a test household.
- Incident steps: disable the affected feature, rotate secrets, assess who was affected, notify as privacy law requires, record the cause.

## 11. Implementation phases

Estimates assume one developer at 15 to 20 hours a week: about 21 weeks plus store review time.

### Phase 0: Validate (2 weeks)
1. Interview 8 people across at least 4 households: last disagreement at home, cost tracking, chores, apps abandoned and why.
2. Try Flatastic and hausync for one week.
3. Recruit 5 or more households with at least 15 testers in total, including both Android and iPhone users.

**Done when:** 3 or more households commit. If fewer, interview more before building.

### Phase 1: Design (2 weeks)
1. Turn section 4 wireframes into a clickable prototype in both themes.
2. Test with 5 people: join, add an expense, finish a chore, change theme.

**Done when:** 4 of 5 complete every task unaided.

### Phase 2: Foundation (4 weeks)
1. Check the name Housemate for conflicts (change only the display name if needed). Register a domain and replace `DOMAIN` everywhere; use it reversed, plus `.app`, as the iOS bundle ID and Android package.
2. Enrol in the Apple and Google developer programs; create a support Gmail address.
3. Create the Expo project, development builds for both platforms, two Supabase projects, the website.
4. Configure Apple and Google sign-in. Apply `0001_init.sql`; generate types.
5. Build sign-in, create/join/leave, invite links, themes, tabs.
6. CI: type-check, lint, unit and permission tests.

**Done when:** an Android phone and an iPhone join one household; a third account cannot read it; themes work.

### Phase 3: Money (3 weeks)
1. Add, edit, void; three split types.
2. Balances, suggested payments, settlements, history.
3. Monthly costs and their scheduled job.

**Done when:** 10 hand-worked scenarios match, balances sum to zero, a monthly cost posts once.

### Phase 4: Chores, shopping, supplies (3 weeks)
1. Chores, rotation, completion, undo, away dates.
2. Shopping and supplies with live updates.
3. Home screen and house rules.

**Done when:** absence, departure, late completion, undo and one-person rotation tests pass.

### Phase 5: Reminders and store readiness (3 weeks)
1. Push registration, reminders function and schedule, quiet hours.
2. Export, account deletion with Apple revocation, web deletion page, privacy and terms.
3. Sentry, backups, icons, splash screens, screenshots, store forms.

**Done when:** push arrives on real Android and iPhone devices, none in quiet hours; deletion and restore tests pass.

### Phase 6: Beta (4 weeks)
1. iPhone testers join through TestFlight; Android testers join a Play closed test.
2. New personal Play accounts need at least 12 testers opted in continuously for 14 days before applying for production access. Keep 15 or more Android testers if possible, so recruit more Android users if Phase 0 gave fewer than 12.
3. Weekly check-ins. Fix security, wrong balances, crashes, confusion, then requests.

**Done when:** no open security or balance bugs, week 4 success target measured, Play production access requested.

### Phase 7: Launch and maintain (ongoing)
1. Submit with EAS Submit; answer review feedback.
2. Release to students at one campus, using a staged rollout on Android for updates.
3. Weekly: crashes, usage limits, backups, reviews. Monthly: dependencies. Yearly: renew Apple membership and domain, update the Expo SDK.

**Later, only after repeated requests:** fairness summary, receipt photos, polls, move-out report.

## 12. Test checklist

| Area | Must pass |
| --- | --- |
| Permissions | Outsiders and removed members read and write nothing in the household |
| Money | $10.01 split two ways gives $5.01 and $5.00; edits and voids recalculate |
| Invites | Expired or revoked codes fail; 13th member is refused |
| Chores | Exactly one open turn per chore, including double taps |
| Account | Deletion works for owner, member and last person |
| Devices | A recent and an older Android phone, a recent and an older iPhone |
| Links | Invite opens the app when installed, the web page when not |
| Upgrades | A new build keeps the user signed in |
| Themes | All screens in Light, Dark and System |
| Failure | Offline, slow network and server error messages appear |

## 13. Risks

| Risk | Response |
| --- | --- |
| Only one housemate uses it | Fast invite, useful from the first session |
| Crowded market | Stay narrow; act on beta evidence |
| Store rejection | Test account notes, in-app deletion, accurate privacy forms, early review |
| Too few Android testers | Recruit from Phase 0 |
| Free project pauses | Weekly check; upgrade trigger in section 2 |
| Wrong balances | Database checks, tests, permanent history |
| Notifications declined | The app works without them |
| Scope growth | Nothing new before beta ends |
| Misuse between housemates | Members can see history; owner can remove members |
