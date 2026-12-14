// A static deployment has no inbox. Only the user's mail app can send this draft.
for (const form of document.querySelectorAll('.studio-form')) {
  const status = form.querySelector('output');
  const copy = form.querySelector('.copy-brief');
  const brief = () => {
    const fields = new FormData(form);
    return [
      'Name: ' + fields.get('name'),
      'Email: ' + fields.get('email'),
      fields.has('discipline') && 'Discipline: ' + fields.get('discipline'),
      '\r\n' + fields.get('brief')
    ].filter(Boolean).join('\r\n');
  };
  form.addEventListener('input', () => { status.textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    status.textContent = 'If your email app did not open, copy the brief and send it by email.';
    location.href = form.action + '?subject=Film%20inquiry&body=' + encodeURIComponent(brief());
  });
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(brief());
        status.textContent = 'Brief copied. Paste it into your email to the studio.';
      } catch {
        status.textContent = 'Clipboard access is unavailable. Select and copy your text manually.';
      }
    });
  }
}
