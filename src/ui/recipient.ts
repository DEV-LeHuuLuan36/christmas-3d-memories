export function mountRecipient(form: HTMLFormElement, fallback: string) {
  const key = 'christmas-recipient';
  const label = form.querySelector<HTMLElement>('[data-recipient-name]')!;
  const input = form.querySelector<HTMLInputElement>('input')!;
  const edit = form.querySelector<HTMLButtonElement>('[data-recipient-edit]')!;
  const save = form.querySelector<HTMLButtonElement>('[data-recipient-save]')!;
  const shared = new URL(location.href).searchParams.get('to');
  let stored: string | null = null;
  try { stored = localStorage.getItem(key); } catch { /* Storage is optional. */ }
  let name = (shared ?? stored)?.trim() || fallback;
  const persist = () => { try { localStorage.setItem(key, name); } catch { /* The URL still works. */ } };
  if (shared !== null) persist();
  label.textContent = name;
  function editing(active: boolean) {
    label.hidden = edit.hidden = active;
    input.hidden = save.hidden = !active;
    if (active) { input.value = name; input.select(); input.focus(); }
    else edit.focus();
  }
  edit.onclick = () => editing(true);
  form.onsubmit = event => {
    event.preventDefault();
    name = input.value.trim() || fallback;
    label.textContent = name;
    persist();
    const url = new URL(location.href);
    url.searchParams.set('to', name);
    history.replaceState(history.state, '', url);
    editing(false);
  };
  input.onkeydown = event => { if (event.key === 'Escape') editing(false); };
  return () => { form.onsubmit = input.onkeydown = edit.onclick = null; };
}
