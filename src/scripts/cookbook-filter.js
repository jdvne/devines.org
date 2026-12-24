// Category, vegetarian and search filters for the cookbook index.
const chips = [...document.querySelectorAll('button.categoryChip[data-category]')];
const vegetarianChip = document.getElementById('vegetarian-filter');
const items = [...document.querySelectorAll('.recipeGridItem')];
const searchInput = document.getElementById('recipe-search');
const countEl = document.getElementById('recipe-count');
const emptyEl = document.getElementById('empty-state');

const params = new URLSearchParams(window.location.search);
let category = chips.some((chip) => chip.dataset.category === params.get('category'))
  ? params.get('category')
  : 'All';
let vegetarian = params.has('vegetarian');

function setPressed(chip, pressed) {
  chip.classList.toggle('selected', pressed);
  chip.setAttribute('aria-pressed', String(pressed));
}

function updateFilter() {
  const words = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let visibleCount = 0;

  chips.forEach((chip) => setPressed(chip, chip.dataset.category === category));
  setPressed(vegetarianChip, vegetarian);

  items.forEach((item) => {
    const { dataset } = item;
    const show =
      (category === 'All' || dataset.category === category) &&
      (!vegetarian || 'vegetarian' in dataset) &&
      words.every((word) => dataset.search.includes(word));
    item.hidden = !show;
    if (show) visibleCount++;

    // Someone looking for vegetarian recipes wants that version of the recipe.
    const url = new URL(item.href);
    if (vegetarian && dataset.variant) url.searchParams.set('version', dataset.variant);
    else url.searchParams.delete('version');
    item.href = url.pathname + url.search;
  });

  const total = items.length;
  countEl.textContent =
    visibleCount === total
      ? `${total} ${total === 1 ? 'recipe' : 'recipes'}`
      : `Showing ${visibleCount} of ${total}`;
  emptyEl.hidden = visibleCount > 0;
}

function syncUrl() {
  const url = new URL(window.location.href);
  if (category === 'All') url.searchParams.delete('category');
  else url.searchParams.set('category', category);
  if (vegetarian) url.searchParams.set('vegetarian', '1');
  else url.searchParams.delete('vegetarian');
  window.history.replaceState({}, '', url);
}

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    category = chip.dataset.category;
    updateFilter();
    syncUrl();
  });
});

vegetarianChip.addEventListener('click', () => {
  vegetarian = !vegetarian;
  updateFilter();
  syncUrl();
});

searchInput.addEventListener('input', updateFilter);

document.getElementById('clear-filters').addEventListener('click', () => {
  category = 'All';
  vegetarian = false;
  searchInput.value = '';
  updateFilter();
  syncUrl();
  searchInput.focus();
});

updateFilter();
