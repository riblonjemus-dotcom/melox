// assets/js/auth-ui.js
import { registerUser, loginUser, getProfile } from './auth.js';

/* ============================================================
 * ERROR TRANSLATION
 * ==========================================================*/
function friendlyError(err) {
  const msg = (err && err.message) || '';
  if (/invalid login credentials/i.test(msg)) return 'Incorrect email or password.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first — check your inbox.';
  if (/user already registered/i.test(msg)) return 'That email is already registered. Try logging in.';
  if (/password.*at least/i.test(msg)) return 'Password must be at least 6 characters.';
  if (/password.*should be/i.test(msg)) return 'Password is too weak. Use at least 6 characters.';
  if (/duplicate key|unique constraint/i.test(msg)) return 'That username is already taken. Try another.';
  if (/rate limit/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
  if (/unable to validate email/i.test(msg)) return 'Please enter a valid email address.';
  if (/invalid.*email/i.test(msg)) return 'Please enter a valid email address.';
  return msg || 'Something went wrong. Please try again.';
}

/* ============================================================
 * FORM HELPERS
 * ==========================================================*/
function showFormError(form, msg) {
  const box = form.querySelector('[data-form-error]');
  if (!box) { alert(msg); return; }
  box.textContent = msg;
  box.hidden = false;
}

function showFormSuccess(form, msg) {
  const box = form.querySelector('[data-form-success]');
  if (!box) return;
  box.textContent = msg;
  box.hidden = false;
}

function clearMessages(form) {
  form.querySelectorAll('[data-form-error], [data-form-success]').forEach(el => {
    el.hidden = true;
    el.textContent = '';
  });
  form.querySelectorAll('.field-error').forEach(el => el.remove());
}

function setFieldError(input, msg) {
  input.classList.add('has-error');
  const field = input.closest('.field');
  if (!field) return;
  let note = field.querySelector('.field-error');
  if (!note) {
    note = document.createElement('small');
    note.className = 'field-error';
    field.appendChild(note);
  }
  note.textContent = msg;
}

function clearFieldErrors(form) {
  form.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
  form.querySelectorAll('.field-error').forEach(el => el.remove());
}

function setSubmitting(form, on) {
  const btn = form.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = on;
    btn.classList.toggle('is-loading', on);
  }
  form.querySelectorAll('input, select').forEach(el => { el.disabled = on; });
}

/* ============================================================
 * REDIRECT AFTER SUCCESS
 * ==========================================================*/
async function redirectAfterAuth() {
  const profile = await getProfile();
  if (profile && profile.role === 'admin') {
    location.href = 'admin.html';
  } else {
    location.href = 'home.html';
  }
}

/* ============================================================
 * REGISTER FORM
 * ==========================================================*/
function wireRegisterForm(form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages(form);
    clearFieldErrors(form);

    const f = form.elements;
    const username    = f.username.value.trim();
    const displayName = (f.displayName.value || '').trim() || username;
    const email       = f.email.value.trim();
    const password    = f.password.value;
    const confirm     = f.confirm.value;

    // Client-side validation — fail fast, save a round trip
    let ok = true;
    if (!username) {
      setFieldError(f.username, 'Please choose a username.');
      ok = false;
    } else if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      setFieldError(f.username, '3–24 characters: letters, numbers, underscores only.');
      ok = false;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(f.email, 'Please enter a valid email address.');
      ok = false;
    }
    if (password.length < 6) {
      setFieldError(f.password, 'Password must be at least 6 characters.');
      ok = false;
    }
    if (password !== confirm) {
      setFieldError(f.confirm, 'Passwords do not match.');
      ok = false;
    }
    if (!ok) return;

    setSubmitting(form, true);
    try {
      const result = await registerUser({ username, displayName, email, password });
      if (result.session) {
        // Email confirmations OFF — we're in
        await redirectAfterAuth();
      } else {
        // Email confirmations ON — user must verify
        showFormSuccess(form,
          'Account created. Please check your email to confirm, then log in.');
        form.reset();
      }
    } catch (err) {
      showFormError(form, friendlyError(err));
    } finally {
      setSubmitting(form, false);
    }
  });
}

/* ============================================================
 * LOGIN FORM
 * ==========================================================*/
function wireLoginForm(form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages(form);
    clearFieldErrors(form);

    const f = form.elements;
    const email    = f.email.value.trim();
    const password = f.password.value;

    if (!email) { setFieldError(f.email, 'Please enter your email.'); return; }
    if (!password) { setFieldError(f.password, 'Please enter your password.'); return; }

    setSubmitting(form, true);
    try {
      await loginUser(email, password);
      await redirectAfterAuth();
    } catch (err) {
      showFormError(form, friendlyError(err));
    } finally {
      setSubmitting(form, false);
    }
  });
}

/* ============================================================
 * AUTO-WIRE — works on any page that includes this module
 * ==========================================================*/
document.addEventListener('DOMContentLoaded', () => {
  const register = document.querySelector('form[data-auth="register"]');
  if (register) wireRegisterForm(register);

  const login = document.querySelector('form[data-auth="login"]');
  if (login) wireLoginForm(login);

  // Convenience: if already logged in, bounce to home
  const page = document.body.dataset.page;
  if ((page === 'login' || page === 'register')) {
    import('./auth.js').then(({ getCurrentUser }) => {
      getCurrentUser().then(user => {
        if (user) redirectAfterAuth();
      }).catch(() => {});
    });
  }
});

/* assets/css/auth.css */

.auth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 100px 20px 60px;
  background:
    radial-gradient(900px 520px at 20% 0%, rgba(46,124,255,.22), transparent 60%),
    radial-gradient(700px 480px at 90% 100%, rgba(56,211,255,.14), transparent 60%),
    var(--black);
}

.auth-shell {
  width: 100%;
  max-width: 460px;
}

.auth-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 26px;
  font-family: 'Outfit', sans-serif;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: .04em;
  color: #fff;
}
.auth-brand em { color: var(--cyan); font-style: normal; }

.auth-card {
  padding: 34px 30px 28px;
  border-radius: var(--radius);
  background: linear-gradient(160deg, rgba(16,32,90,.62), rgba(7,12,30,.9));
  border: 1px solid rgba(56,211,255,.28);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow);
}

.auth-card__head {
  margin-bottom: 22px;
  text-align: center;
}
.auth-card__head h1 {
  font-size: 1.6rem;
  font-weight: 800;
  margin-bottom: 6px;
}
.auth-card__head p {
  color: var(--muted);
  font-size: .9rem;
}

.auth-form { display: flex; flex-direction: column; gap: 14px; }

.auth-form .field { display: flex; flex-direction: column; gap: 7px; }

.auth-form label {
  font-size: .74rem;
  font-weight: 600;
  letter-spacing: .05em;
  text-transform: uppercase;
  color: var(--muted-2);
}

.auth-form input {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(4,7,20,.72);
  border: 1px solid var(--blue-line, #1D3585);
  color: var(--text);
  font-family: inherit;
  font-size: .95rem;
  outline: none;
  transition: border-color .2s, box-shadow .2s;
}
.auth-form input::placeholder { color: var(--muted-2); }
.auth-form input:focus {
  border-color: var(--cyan);
  box-shadow: 0 0 0 3px rgba(56,211,255,.16);
}
.auth-form input.has-error {
  border-color: var(--red, #FF2A55);
  box-shadow: 0 0 0 3px rgba(255,42,85,.14);
}
.auth-form input:disabled { opacity: .6; cursor: not-allowed; }

.auth-form .field-error {
  font-size: .76rem;
  color: #FF8A9F;
  margin-top: 2px;
  display: block;
}

.auth-form__hint {
  font-size: .72rem;
  color: var(--muted-2);
  margin-top: 4px;
}

.auth-alert {
  padding: 11px 14px;
  border-radius: 10px;
  font-size: .86rem;
  line-height: 1.45;
}
.auth-alert[data-form-error] {
  background: rgba(255,42,85,.12);
  border: 1px solid rgba(255,42,85,.45);
  color: #FF8A9F;
}
.auth-alert[data-form-success] {
  background: rgba(44,224,168,.12);
  border: 1px solid rgba(44,224,168,.45);
  color: #7FF0C9;
}

.auth-submit {
  margin-top: 6px;
  padding: 13px 22px;
  border-radius: 99px;
  background: linear-gradient(135deg, #2B7BFF, #143896);
  border: 1px solid rgba(56,211,255,.45);
  color: #fff;
  font-family: inherit;
  font-size: .98rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: transform .25s var(--ease), box-shadow .25s, border-color .25s;
  box-shadow: 0 10px 26px -10px rgba(46,124,255,.9);
}
.auth-submit:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 16px 34px -10px rgba(56,211,255,.75);
  border-color: var(--cyan);
}
.auth-submit:disabled { opacity: .7; cursor: wait; }

.auth-submit .spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255,255,255,.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: auth-spin .7s linear infinite;
  display: none;
}
.auth-submit.is-loading .spinner { display: inline-block; }
@keyframes auth-spin { to { transform: rotate(360deg); } }

.auth-foot {
  margin-top: 22px;
  text-align: center;
  font-size: .9rem;
  color: var(--muted);
}
.auth-foot a {
  color: var(--cyan-soft, #7CE8FF);
  font-weight: 600;
  transition: color .2s;
}
.auth-foot a:hover { color: var(--cyan); }

.auth-back {
  display: block;
  text-align: center;
  margin-top: 20px;
  font-size: .84rem;
  color: var(--muted-2);
}
.auth-back:hover { color: var(--cyan-soft); }

@media (max-width: 480px) {
  .auth-card { padding: 26px 20px 22px; }
  .auth-card__head h1 { font-size: 1.4rem; }
}