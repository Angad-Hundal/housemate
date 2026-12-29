import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@5';

const env = (key: string) => Deno.env.get(key)!;

async function revokeApple(code: string, appleUserId: string) {
  const key = await importPKCS8(env('APPLE_PRIVATE_KEY'), 'ES256');
  const secret = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: env('APPLE_KEY_ID') })
    .setIssuer(env('APPLE_TEAM_ID'))
    .setSubject(env('APPLE_BUNDLE_ID'))
    .setAudience('https://appleid.apple.com')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
  const post = (path: string, extra: Record<string, string>) =>
    fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: env('APPLE_BUNDLE_ID'),
        client_secret: secret,
        ...extra,
      }),
    });
  const tokenResponse = await post('token', { grant_type: 'authorization_code', code });
  if (!tokenResponse.ok) throw new Error('Apple token exchange failed');
  const { refresh_token, id_token } = await tokenResponse.json();
  const payloadPart = id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const payload = JSON.parse(atob(payloadPart));
  if (payload.sub !== appleUserId) throw new Error('Wrong Apple account');
  const revokeResponse = await post('revoke', {
    token: refresh_token,
    token_type_hint: 'refresh_token',
  });
  if (!revokeResponse.ok) throw new Error('Apple revoke failed');
}

Deno.serve(async request => {
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const jwt = (request.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return new Response('unauthorized', { status: 401 });

  try {
    const apple = user.identities?.find(identity => identity.provider === 'apple');
    if (apple) {
      const { appleCode } = await request.json();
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
