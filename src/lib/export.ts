import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase } from './supabase';

export async function exportHousehold(householdId: string): Promise<void> {
  const [
    household,
    members,
    expenses,
    shares,
    settlements,
    recurring,
    chores,
    turns,
    away,
    shopping,
    supplies,
  ] = await Promise.all([
    supabase.from('households').select('*').eq('id', householdId).single(),
    supabase.from('members').select('*').eq('household_id', householdId),
    supabase.from('expenses').select('*').eq('household_id', householdId),
    supabase.from('expense_shares').select('*').eq('household_id', householdId),
    supabase.from('settlements').select('*').eq('household_id', householdId),
    supabase.from('recurring_expenses').select('*').eq('household_id', householdId),
    supabase.from('chores').select('*').eq('household_id', householdId),
    supabase.from('chore_turns').select('*').eq('household_id', householdId),
    supabase.from('away_periods').select('*').eq('household_id', householdId),
    supabase.from('shopping_items').select('*').eq('household_id', householdId),
    supabase.from('supplies').select('*').eq('household_id', householdId),
  ]);
  const results = [household, members, expenses, shares, settlements, recurring, chores, turns, away, shopping, supplies];
  const error = results.find(result => result.error)?.error;
  if (error) throw error;

  const payload = {
    exportedAt: new Date().toISOString(),
    household: household.data,
    members: members.data ?? [],
    expenses: expenses.data ?? [],
    expenseShares: shares.data ?? [],
    settlements: settlements.data ?? [],
    recurringExpenses: recurring.data ?? [],
    chores: chores.data ?? [],
    choreTurns: turns.data ?? [],
    awayPeriods: away.data ?? [],
    shoppingItems: shopping.data ?? [],
    supplies: supplies.data ?? [],
  };
  const file = new File(Paths.cache, `housemate-${householdId}.json`);
  file.write(JSON.stringify(payload, null, 2));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export Housemate data',
  });
}
