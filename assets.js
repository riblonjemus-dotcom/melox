const db = window.MELOX_DB;

async function getSession() {
  const { data: { session } } = await db.auth.getSession();
  return session;
}

async function getProfile() {
  const session = await getSession();
  if (!session) return null;
  const { data } = await db
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single();
  return data;
}

async function signUp(email, password, username) {
  const { data, error } = await db.auth.signUp({
    email, password,
    options: { data: { username, display_name: username } }
  });
  if (error) throw error;
  return data;
}

async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await db.rpc('log_activity', { p_action: 'login', p_details: { email } });
  return data;
}

async function signOut() {
  await db.auth.signOut();
  window.location.href = 'index.html';
}

// Guard: require any logged-in, non-banned user
async function requireLogin() {
  const session = await getSession();
  if (!session) { location.href = 'index.html#login'; return null; }
  const profile = await getProfile();
  if (!profile || profile.is_banned) {
    await db.auth.signOut();
    location.href = 'index.html#banned';
    return null;
  }
  return { session, profile };
}

// Guard: require admin
async function requireAdmin() {
  const ctx = await requireLogin();
  if (!ctx) return null;
  if (ctx.profile.role !== 'admin') {
    location.href = 'user.html';
    return null;
  }
  return ctx;
}

// Update navbar on every page
db.auth.onAuthStateChange(async (_event, session) => {
  const el = document.getElementById('authArea');
  if (!el) return;
  if (session) {
    const profile = await getProfile();
    if (!profile || profile.is_banned) return signOut();
    const adminLink = profile.role === 'admin'
      ? `<a class="btn btn--outline btn--sm" href="admin.html">Admin</a>` : '';
    el.innerHTML = `
      <a class="btn btn--outline btn--sm" href="user.html">${profile.username}</a>
      ${adminLink}
      <button class="btn btn--primary btn--sm" onclick="signOut()">Log out</button>`;
  } else {
    el.innerHTML = `
      <button class="btn btn--outline btn--sm" onclick="openAuthModal()">Log in</button>
      <button class="btn btn--primary btn--sm" onclick="openAuthModal('signup')">Sign up</button>`;
  }
});