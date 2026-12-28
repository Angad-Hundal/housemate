import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (key: string) => Deno.env.get(key)!;

Deno.serve(async request => {
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const jwt = (request.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return new Response('unauthorized', { status: 401 });

  const apple = user.identities?.find(identity => identity.provider === 'apple');
  if (apple) return new Response('apple sign-in required', { status: 400 });

  const { error } = await db.rpc('delete_account');
  if (error) return new Response('deletion failed', { status: 500 });
  return new Response('ok');
});
