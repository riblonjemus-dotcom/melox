// supabase/functions/admin-delete-user/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization') || '';
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: auth } } }
  );
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  // Verify caller is admin
  const { data: profile } = await userClient
    .from('profiles').select('role, is_banned').eq('id', user.id).single();
  if (!profile || profile.role !== 'admin' || profile.is_banned) {
    return new Response('Forbidden', { status: 403 });
  }

  const { user_id } = await req.json();
  if (!user_id || user_id === user.id) {
    return new Response('Invalid target', { status: 400 });
  }

  // Service role client deletes the auth user (cascades to profile + user data)
  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const { error } = await adminClient.auth.admin.deleteUser(user_id);
  if (error) return new Response(error.message, { status: 500 });
  return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
});