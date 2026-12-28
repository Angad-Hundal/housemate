import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (key: string) => Deno.env.get(key)!;
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));

Deno.serve(async request => {
  if (request.headers.get('x-cron-secret') !== env('CRON_SECRET')) {
    return new Response('forbidden', { status: 403 });
  }

  const { data: houses, error } = await db.from('households').select('id, timezone');
  if (error) return new Response(error.message, { status: 500 });

  for (const house of houses ?? []) {
    const { data: turns } = await db
      .from('chore_turns')
      .select('id, member_id, reminded_on, chores(title)')
      .eq('household_id', house.id)
      .is('done_at', null);

    for (const turn of turns ?? []) {
      const title = (turn.chores as unknown as { title: string }).title;
      await db.from('chore_turns').update({ reminded_on: new Date().toISOString().slice(0, 10) }).eq('id', turn.id);
      void title;
    }
  }

  return new Response('ok');
});
