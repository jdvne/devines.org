// Switches a recipe between "as written" and the variants declared in its frontmatter.
const STORAGE_KEY = `recipe-variant-${window.location.pathname}`;
const PARAM = 'version';

const picker = document.getElementById('variant-picker');
const content = document.getElementById('recipe-content');

function show(slug) {
  content.querySelectorAll('[data-variant], [data-variant-omit]').forEach((line) => {
    const { variant, variantOmit } = line.dataset;
    line.hidden = variant ? variant !== slug : variantOmit.split(' ').includes(slug);
  });
  picker.querySelectorAll('[data-variant-note]').forEach((note) => {
    note.hidden = note.dataset.variantNote !== slug;
  });
  document.dispatchEvent(new CustomEvent('recipe:variant'));
}

function remember(slug) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set(PARAM, slug);
  else url.searchParams.delete(PARAM);
  window.history.replaceState({}, '', url);
  try {
    if (slug) localStorage.setItem(STORAGE_KEY, slug);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

function initialVariant() {
  const fromUrl = new URLSearchParams(window.location.search).get(PARAM);
  if (fromUrl) return fromUrl;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

if (picker && content) {
  const radios = [...picker.querySelectorAll('input[type="radio"]')];
  // The browser may restore an earlier choice by itself, so set every radio.
  const initial = radios.find((radio) => radio.value === initialVariant()) ?? radios[0];
  initial.checked = true;
  show(initial.value);
  picker.hidden = false;

  picker.addEventListener('change', (event) => {
    show(event.target.value);
    remember(event.target.value);
  });
}
