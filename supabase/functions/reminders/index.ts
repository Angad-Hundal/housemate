import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (key: string) => Deno.env.get(key)!;
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));

const expo = async (path: string, body: unknown) => {
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env('EXPO_ACCESS_TOKEN')}`,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Expo ${response.status}`);
  return (await response.json()).data;
};

async function checkReceipts() {
  const before = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: rows } = await db
    .from('push_receipts')
    .select('*')
    .lt('created_at', before)
    .limit(300);
  if (!rows?.length) return;
  const receipts = await expo('getReceipts', { ids: rows.map(row => row.id) });
  for (const row of rows) {
    const result = receipts[row.id];
    if (result?.details?.error === 'DeviceNotRegistered') {
      await db.from('push_tokens').delete().eq('token', row.token);
    }
    if (result || Date.now() - Date.parse(row.created_at) > 86_400_000) {
      await db.from('push_receipts').delete().eq('id', row.id);
    }
  }
}

function localParts(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find(part => part.type === type)!.value;
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    time: `${value('hour')}:${value('minute')}:00`,
  };
}

function isQuiet(time: string, start: string, end: string) {
  return start <= end ? time >= start && time < end : time >= start || time < end;
}

async function send(memberId: string, preference: 'notify_chores' | 'notify_supplies', timeZone: string, body: string) {
  const { data: member } = await db
    .from('members')
    .select('user_id')
    .eq('id', memberId)
    .is('left_at', null)
    .maybeSingle();
  if (!member?.user_id) return false;

  const { data: profile } = await db
    .from('profiles')
    .select('*')
    .eq('id', member.user_id)
    .single();
  if (!profile?.[preference]) return false;
  const local = localParts(timeZone);
  if (isQuiet(local.time, profile.quiet_start, profile.quiet_end)) return false;

  const { data: tokens } = await db
    .from('push_tokens')
    .select('token')
    .eq('user_id', member.user_id);
  let sent = false;
  for (const { token } of tokens ?? []) {
    const ticket = await expo('send', {
      to: token,
      title: 'Housemate',
      body,
      sound: 'default',
      channelId: 'reminders',
    });
    if (ticket.status === 'ok') {
      sent = true;
      await db.from('push_receipts').insert({ id: ticket.id, token });
    } else if (ticket.details?.error === 'DeviceNotRegistered') {
      await db.from('push_tokens').delete().eq('token', token);
    }
  }
  return sent;
}

Deno.serve(async request => {
  if (request.headers.get('x-cron-secret') !== env('CRON_SECRET')) {
    return new Response('forbidden', { status: 403 });
  }
  await checkReceipts();
  const { data: houses, error } = await db
    .from('households')
    .select('id,timezone');
  if (error) return new Response(error.message, { status: 500 });

  for (const house of houses ?? []) {
    const today = localParts(house.timezone).date;
    const { data: turns } = await db
      .from('chore_turns')
      .select('id,member_id,reminded_on,chores(title)')
      .eq('household_id', house.id)
      .is('done_at', null)
      .lte('due_on', today);
    for (const turn of turns ?? []) {
      if (turn.reminded_on === today) continue;
      const title = (turn.chores as unknown as { title: string }).title;
      if (await send(turn.member_id, 'notify_chores', house.timezone, `Your turn: ${title}`)) {
        await db.from('chore_turns').update({ reminded_on: today }).eq('id', turn.id);
      }
    }

    const { data: lowSupplies } = await db
      .from('supplies')
      .select('*')
      .eq('household_id', house.id)
      .eq('is_low', true)
      .is('reminded_on', null);
    const { data: people } = await db
      .from('members')
      .select('id')
      .eq('household_id', house.id)
      .is('left_at', null)
      .order('joined_at');
    for (const supply of lowSupplies ?? []) {
      if (!people?.length) break;
      const responsible = people[supply.turn_index % people.length].id;
      if (await send(responsible, 'notify_supplies', house.timezone, `Running low: ${supply.name}. Your turn to buy.`)) {
        await db.from('supplies').update({ reminded_on: today }).eq('id', supply.id);
      }
    }
  }
  return new Response('ok');
});
