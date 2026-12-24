async function sample(id) {
  const response = await fetch(document.getElementById(id).href, { redirect: 'error' });
  if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
  return response;
}

async function hash(bytes) {
  const digest = await crypto.subtle.digest('SHA-512', bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

async function compare() {
  const [text, signature] = await Promise.all([sample('original'), sample('signature')]);
  const original = new Uint8Array(await text.arrayBuffer());
  const record = await signature.text();
  const expected = /; bh=([A-Za-z0-9+/]{86}==); b=/.exec(record)?.[1];
  const period = original.lastIndexOf(0x2e);
  if (period < 0 || !expected) throw new Error('Unexpected text or signature format');

  // Edit the raw bytes so the browser cannot normalize the signed line endings.
  const edited = original.slice();
  edited[period] = 0x21;
  const [before, after] = await Promise.all([hash(original), hash(edited)]);
  if (before !== expected) throw new Error('The downloaded sample differs from its recorded hash');

  const preview = document.getElementById('preview');
  const result = document.getElementById('result');
  const toggle = document.getElementById('toggle');
  const save = document.getElementById('save-edit');
  save.href = URL.createObjectURL(new Blob([edited], { type: 'text/plain' }));
  const decoder = new TextDecoder();
  const punctuation = document.createElement('mark');
  preview.replaceChildren(decoder.decode(original.subarray(0, period)), punctuation,
    decoder.decode(original.subarray(period + 1)));

  function show(changed) {
    const digest = changed ? after : before;
    punctuation.textContent = changed ? '!' : '.';
    document.getElementById('digest').textContent = `${digest.slice(0, 12)}...${digest.slice(-10)}`;
    result.textContent = digest === expected ? 'Matches the recorded hash' : 'Different hash after one edit';
    result.classList.toggle('changed', digest !== expected);
    toggle.textContent = changed ? 'Restore original' : 'Change one byte';
    save.hidden = !changed;
  }

  show(false);
  toggle.addEventListener('click', () => show(save.hidden));
  document.getElementById('comparison').hidden = false;
  document.getElementById('manual').hidden = true;
}

compare().catch(error => {
  console.error('One-byte comparison unavailable:', error);
  document.getElementById('manual').prepend('The automatic comparison is unavailable. ');
});
