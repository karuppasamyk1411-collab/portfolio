const $ = (s) => document.querySelector(s);
const setup = document.querySelector('meta[name="admin-mode"]').content === 'setup';

const say = (message, kind = 'error') => {
  $('#status').textContent = message;
  $('#status').className = kind;
};

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Something went wrong (${res.status})`);
  return data;
}

if (setup) {
  $('#title').textContent = 'Set up admin sign-in';
  $('#intro').textContent = 'First time here. Protect the admin page with a password and your authenticator app. This is saved on this computer only.';
  $('#submit').textContent = 'Create sign-in';
  $('#password').autocomplete = 'new-password';
  $('#confirm-row').hidden = false;
  $('#confirm').required = true;
  $('#setup-key').hidden = false;
  fetch('/admin/api/setup')
    .then((r) => r.json())
    .then(({ secret, uri }) => {
      $('#key').textContent = secret.match(/.{1,4}/g).join(' ');
      $('#open-app').href = uri;
      $('#copy').onclick = async () => {
        await navigator.clipboard?.writeText(secret).catch(() => {});
        $('#copy').textContent = 'Copied';
      };
    })
    .catch(() => say('Could not start setup: reload the page.'));
} else {
  $('#intro').textContent = 'Sign in with your password and the code from your authenticator app.';
  $('#submit').textContent = 'Sign in';
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (setup && $('#password').value !== $('#confirm').value) return say('The two passwords are different.');
  $('#submit').disabled = true;
  say('Checking…', 'info');
  try {
    await post(setup ? '/admin/api/setup' : '/admin/api/login', { password: $('#password').value, code: $('#code').value });
    location.href = '/admin';
  } catch (err) {
    say(err.message);
    $('#code').value = '';
    $('#submit').disabled = false;
  }
});
