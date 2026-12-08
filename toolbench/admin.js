// Everything from visitors is added with textContent, never as HTML.
const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const call = (url, method = 'GET', body) =>
  fetch(url, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });

function showLogin(message = '') {
  $('#dash').hidden = true;
  $('#login').hidden = false;
  $('#usage').replaceChildren();
  $('#messages').replaceChildren();
  $('#status').textContent = message;
}

async function load(first) {
  const r = await call('/api/admin');
  if (r.status === 401) return showLogin(first ? '' : 'Please log in again.');
  if (!r.ok) return ($('#status').textContent = 'Could not load data. Check the database setup.');
  const { messages, usage } = await r.json();
  if (first) loadAds();
  $('#login').hidden = true;
  $('#dash').hidden = false;
  $('#status').textContent = '';
  $('#uses').textContent = usage.reduce((t, u) => t + Number(u.uses), 0);
  $('#count').textContent = messages.length;

  $('#usage').replaceChildren(...(usage.length ? usage.map((u) => {
    const row = el('div', undefined, 'row');
    const bar = el('progress');
    bar.max = usage[0].uses;
    bar.value = u.uses;
    row.append(el('span', u.tool), el('b', u.uses), bar);
    return row;
  }) : [el('p', 'No tool has been used yet.')]));

  $('#messages').replaceChildren(...(messages.length ? messages.map((m) => {
    const card = el('div', undefined, 'surface msg');
    const del = el('button', 'Delete', 'button');
    del.type = 'button';
    // Second click confirms
    del.onclick = async () => {
      if (del.textContent === 'Delete') return (del.textContent = 'Click again to delete');
      const d = await call('/api/admin', 'DELETE', { id: m.id });
      if (d.ok) load(); else $('#status').textContent = 'Could not delete.';
    };
    card.append(el('p', m.message), el('small', `${m.email || 'No email'} · ${new Date(m.created_at).toLocaleString('en-IN')}`), el('br'), del);
    return card;
  }) : [el('p', 'No messages yet.')]));
}

// Ads
let banner = '';
const fields = ['mode', 'link', 'alt', 'client', 'slot'];
const preview = () => { $('#preview').hidden = !banner; if (banner) $('#preview').src = banner; };
async function loadAds() {
  const r = await call('/api/ads');
  if (!r.ok) return;
  const ads = await r.json();
  fields.forEach((f) => { $('#' + f).value = ads[f] || (f === 'mode' ? 'off' : ''); });
  banner = ads.image || '';
  preview();
}
$('#file').onchange = () => {
  const f = $('#file').files[0];
  if (!f) return;
  if (f.size > 200 * 1024) { $('#file').value = ''; return ($('#adStatus').textContent = 'That image is over 200 KB.'); }
  const reader = new FileReader();
  reader.onload = () => { banner = reader.result; preview(); $('#adStatus').textContent = ''; };
  reader.readAsDataURL(f);
};
$('#ads').onsubmit = async (e) => {
  e.preventDefault();
  const body = { image: banner };
  fields.forEach((f) => { body[f] = $('#' + f).value; });
  const r = await call('/api/ads', 'PUT', body);
  const data = await r.json().catch(() => ({}));
  $('#adStatus').textContent = r.ok ? 'Saved.' : data.error || 'Could not save.';
};

$('#login').onsubmit = async (e) => {
  e.preventDefault();
  $('#status').textContent = 'Checking…';
  const r = await call('/api/login', 'POST', { user: $('#user').value, password: $('#password').value });
  $('#password').value = '';
  if (r.ok) { await load(); return loadAds(); }
  const data = await r.json().catch(() => ({}));
  $('#status').textContent = data.error || 'Login failed.';
};
$('#refresh').onclick = () => load();
$('#logout').onclick = async () => { await call('/api/logout', 'POST'); showLogin('You are logged out.'); };
load(true);
