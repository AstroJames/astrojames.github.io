export function normalize(value = '') {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function matchesPublication(record, filters) {
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  return (!filters.year || record.year === filters.year)
    && (!filters.topic || record.topics.includes(filters.topic))
    && (!filters.authorship || record.authorship === filters.authorship)
    && terms.every(term => record.search.includes(term));
}

export function comparePublications(a, b, order = 'newest') {
  const dates = a.date.localeCompare(b.date);
  return (order === 'oldest' ? dates : -dates) || a.search.localeCompare(b.search);
}

export function initPublications(root) {
  const form = root.querySelector('form');
  const toggle = form.querySelector('.publication-toggle');
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') !== 'true');
  });
  const results = root.querySelector('#publication-results');
  const count = root.querySelector('.publication-count');
  const empty = root.querySelector('.publication-empty');
  const records = [...results.querySelectorAll('.publication-item')].map(element => ({
    element,
    year: element.dataset.year,
    date: element.dataset.date,
    authorship: element.dataset.authorship,
    topics: element.dataset.topics.split('|'),
    search: normalize(element.textContent),
  }));

  const url = new URL(location.href);
  for (const field of form.elements) {
    if (!field.name || !url.searchParams.has(field.name)) continue;
    const value = url.searchParams.get(field.name);
    if (!field.options || [...field.options].some(option => option.value === value)) field.value = value;
  }

  let currentOrder;
  function update() {
    const filters = Object.fromEntries(new FormData(form));
    let active = 0;
    for (const [key, value] of Object.entries(filters)) {
      if (!value || (key === 'sort' && value === 'newest')) {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, value);
        if (key !== 'query') active++;
      }
    }
    toggle.textContent = active ? 'Filters (' + active + ')' : 'Filters';
    url.hash = location.hash;
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    // Moving results on search blur can cancel the click that opened an abstract.
    if (filters.sort !== currentOrder) {
      currentOrder = filters.sort;
      records.sort((a, b) => comparePublications(a, b, currentOrder));
      results.append(...records.map(record => record.element));
    }
    let visible = 0;
    for (const record of records) {
      record.element.hidden = !matchesPublication(record, filters);
      if (!record.element.hidden) visible++;
    }
    count.textContent = 'Showing ' + visible + ' of ' + records.length + ' works';
    empty.hidden = visible !== 0;
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  // Native reset restores field values after the reset event is dispatched.
  form.addEventListener('reset', () => setTimeout(update, 0));
  form.hidden = false;
  count.hidden = false;
  update();
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-publication-browser]').forEach(initPublications);
}
