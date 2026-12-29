const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('database foundation migration contains RLS and foundation tables', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/0001_init.sql'), 'utf8');
  assert.match(migration, /create table public\.profiles/);
  assert.match(migration, /create table public\.households/);
  assert.match(migration, /create table public\.members/);
  assert.match(migration, /alter table public\.households enable row level security/);
  assert.match(migration, /create function public\.create_household/);
  assert.match(migration, /create function public\.join_household/);
  assert.match(migration, /create function public\.remove_member/);
});

test('Expo foundation exposes automatic themes and all five tabs', () => {
  const tabs = fs.readdirSync(path.join(root, 'app', '(tabs)'));
  for (const screen of ['index.tsx', 'money.tsx', 'chores.tsx', 'shopping.tsx', 'house.tsx']) {
    assert.ok(tabs.includes(screen), `missing ${screen}`);
  }
  const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  assert.equal(appJson.expo.userInterfaceStyle, 'automatic');
});

test('CI runs typecheck, lint, and tests', () => {
  const ci = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ci, /npm run typecheck/);
  assert.match(ci, /npm run lint/);
  assert.match(ci, /npm test/);
});

test('Phase 3 money migration adds guarded recurring costs', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/0003_money.sql'), 'utf8');
  assert.match(migration, /create or replace function public\.insert_expense/);
  assert.match(migration, /create or replace function public\.add_settlement/);
  assert.match(migration, /create or replace function public\.add_recurring_expense/);
  assert.match(migration, /revoke insert, update, delete on public\.recurring_expenses/);
});

test('Phase 4 migration guards household task writes', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/0004_household_tasks.sql'), 'utf8');
  assert.match(migration, /create or replace function public\.create_chore/);
  assert.match(migration, /create or replace function public\.set_away/);
  assert.match(migration, /create or replace function public\.add_shopping_item/);
  assert.match(migration, /create or replace function public\.add_supply/);
  assert.match(migration, /create or replace function public\.update_house_rules/);
  assert.match(migration, /revoke insert, update, delete on public\.shopping_items, public\.supplies/);
});

test('Phase 5 includes reminders, export, deletion, privacy, and backups', () => {
  const reminders = fs.readFileSync(path.join(root, 'supabase/functions/reminders/index.ts'), 'utf8');
  const deletion = fs.readFileSync(path.join(root, 'supabase/functions/delete-account/index.ts'), 'utf8');
  const exportFile = fs.readFileSync(path.join(root, 'src/lib/export.ts'), 'utf8');
  const backup = fs.readFileSync(path.join(root, '.github/workflows/backup.yml'), 'utf8');
  const privacy = fs.readFileSync(path.join(root, 'site/privacy.html'), 'utf8');

  assert.match(reminders, /CRON_SECRET/);
  assert.match(reminders, /quiet_start/);
  assert.match(reminders, /getReceipts/);
  assert.match(deletion, /revokeApple/);
  assert.match(exportFile, /Sharing\.shareAsync/);
  assert.match(backup, /pg_dump/);
  assert.match(backup, /AES256/);
  assert.match(privacy, /28 days/);
});
