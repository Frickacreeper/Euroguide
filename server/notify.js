// Supabase > Edge Functions, named "notify", with "Verify JWT" switched off: it checks the personal code itself.
// Tells the phones of the sender's friends that a postcard has arrived. The message is empty; the app supplies the words.
const base64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = value => base64(new TextEncoder().encode(JSON.stringify(value)));
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };

export async function handle(request, env, send = fetch) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const rpc = async (name, args) => {
    // Newer projects have a secret key, which only goes in the apikey header; older ones a service_role token.
    const secret = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}').default, token = env('SUPABASE_SERVICE_ROLE_KEY');
    const auth = secret ? { apikey: secret } : { apikey: token, Authorization: `Bearer ${token}` };
    const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!res.ok) throw new Error(`${name}: ${await res.text()}`);
    return res.status === 204 ? null : res.json();
  };
  try {
    let keys = await rpc('mail_push_key', {});
    if (!keys) { // the first call makes the key that push services know this app by
      const pair = await crypto.subtle.generateKey(CURVE, true, ['sign']);
      keys = await rpc('mail_push_key', { p_public: base64(await crypto.subtle.exportKey('raw', pair.publicKey)), p_private: await crypto.subtle.exportKey('jwk', pair.privateKey) });
    }
    const { secret, id } = await request.json();
    const targets = await rpc('mail_push_targets', { p_secret: secret, p_id: id });
    const key = await crypto.subtle.importKey('jwk', keys.privateKey, CURVE, false, ['sign']);
    await Promise.allSettled(targets.map(async endpoint => {
      const claim = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://frickacreeper.github.io/Euroguide/' })}`;
      const signature = base64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(claim)));
      const res = await send(endpoint, { method: 'POST', headers: { TTL: '604800', Urgency: 'normal', Authorization: `vapid t=${claim}.${signature}, k=${keys.publicKey}` } });
      if (res.status === 404 || res.status === 410) await rpc('mail_push_gone', { p_endpoint: endpoint }); // the app was removed from that phone
    }));
    return new Response(JSON.stringify({ told: targets.length }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('{}', { status: 400, headers: CORS });
  }
}
globalThis.Deno?.serve(request => handle(request, name => Deno.env.get(name)));
