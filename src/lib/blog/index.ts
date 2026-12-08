const form = document.querySelector<HTMLFormElement>('.post-search');
if (form) {
  const search = form.querySelector<HTMLInputElement>('input[type=search]')!;
  const buttons = [...form.querySelectorAll<HTMLButtonElement>('button[data-facet]')];
  const rows = [...document.querySelectorAll<HTMLElement>('.post-row')].map(row => ({
    row, tags: JSON.parse(row.dataset.tags!) as string[]
  }));
  const groups = document.querySelectorAll<HTMLElement>('.post-group');
  const empty = document.querySelector<HTMLElement>('#no-posts')!;
  const pages = document.querySelector<HTMLElement>('.post-pages')!;
  const prev = pages.querySelector<HTMLButtonElement>('#prev-page')!;
  const next = pages.querySelector<HTMLButtonElement>('#next-page')!;
  const status = form.querySelector('output')!;
  const clear = form.querySelector<HTMLButtonElement>('[type=reset]')!;
  const facetKeys = ['category', 'tag', 'month'] as const;
  type Facet = typeof facetKeys[number];
  const selected = {category:'', tag:'', month:''};
  let page = 1;

  function draw() {
    const query = search.value.trim().toLowerCase();
    const matches = rows.filter(({row, tags}) =>
      row.dataset.text!.includes(query) &&
      (!selected.category || row.dataset.category === selected.category) &&
      (!selected.tag || tags.includes(selected.tag)) &&
      (!selected.month || row.dataset.month === selected.month));
    const totalPages = Math.max(1, Math.ceil(matches.length / 8));
    page = Math.min(page, totalPages);
    const visible = new Set(matches.slice((page - 1) * 8, page * 8));
    for (const entry of rows) entry.row.hidden = !visible.has(entry);
    for (const group of groups) group.hidden = !group.querySelector('.post-row:not([hidden])');
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(selected[button.dataset.facet as Facet] === button.value));
    }
    status.value = '共 ' + matches.length + ' 篇';
    clear.disabled = !search.value && !facetKeys.some(key => selected[key]);
    empty.hidden = matches.length > 0;
    pages.hidden = totalPages === 1;
    pages.querySelector('output')!.value = page + ' / ' + totalPages;
    prev.disabled = page === 1;
    next.disabled = page === totalPages;
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    search.value = params.get('q') ?? '';
    for (const key of facetKeys) selected[key] = params.get(key) ?? '';
    const archive = form?.querySelector<HTMLDetailsElement>('.month-index');
    if (archive && selected.month) archive.open = true;
    const n = Number(params.get('page'));
    page = Number.isSafeInteger(n) && n > 0 ? n : 1;
    draw();
  }

  function update(push = true) {
    draw();
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({...selected, q:search.value, page:page > 1 ? String(page) : ''})) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url);
  }
  search.oninput = () => { page = 1; update(false); };
  form.onsubmit = event => { event.preventDefault(); page = 1; update(); };
  for (const button of buttons) {
    button.onclick = () => {
      const key = button.dataset.facet as Facet;
      selected[key] = selected[key] === button.value ? '' : button.value;
      page = 1;
      update();
    };
  }
  form.onreset = event => {
    event.preventDefault();
    search.value = '';
    for (const key of facetKeys) selected[key] = '';
    page = 1;
    update();
    search.focus();
  };
  function turnPage(offset: number) {
    page += offset;
    update();
    document.querySelector<HTMLAnchorElement>('.post-row:not([hidden]) h3 a')?.focus();
  }
  prev.onclick = () => turnPage(-1);
  next.onclick = () => turnPage(1);
  const aside = document.querySelector<HTMLElement>('.journal-tools')!;
  aside.querySelector('details')!.open = !matchMedia('(max-width:48rem)').matches;
  aside.hidden = false;
  restore();
  window.addEventListener('popstate', restore);
  window.addEventListener('pageshow', restore);
}
