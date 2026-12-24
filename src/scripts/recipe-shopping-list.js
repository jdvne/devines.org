// Sends a recipe's ingredients to another app: the share sheet where there is one, and the clipboard.
// Only what is on the page counts: the chosen variant, less anything already ticked.
const shareBtn = document.getElementById('share-list');
const copyBtn = document.getElementById('copy-list');
const status = document.getElementById('kitchen-status');

function itemText(line) {
  return line.textContent.replace(/\s+/g, ' ').trim();
}

function shoppingList() {
  const lines = [...document.querySelectorAll('#recipe-content li.task-list-item')].filter(
    (line) => !line.hidden,
  );
  return lines.filter((line) => !line.querySelector('input').checked).map(itemText);
}

function listTitle() {
  const variant = document.querySelector('#variant-picker input:checked');
  const title = document.querySelector('h1').textContent.trim();
  return variant?.value ? `${title} (${variant.dataset.name.toLowerCase()})` : title;
}

function count(items) {
  return `${items.length} ${items.length === 1 ? 'ingredient' : 'ingredients'}`;
}

function copyWithSelection(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  return copied;
}

async function copy(items) {
  // One ingredient per line and no heading, so a list app can take each line as an item.
  const text = items.join('\n');
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = copyWithSelection(text);
  }
  status.textContent = copied
    ? `Copied ${count(items)}.`
    : 'This browser would not copy the list.';
}

async function share(items) {
  const title = listTitle();
  try {
    await navigator.share({ title, text: `${title}\n\n${items.join('\n')}` });
    status.textContent = '';
  } catch (error) {
    // AbortError means the share sheet was closed.
    if (error.name !== 'AbortError') await copy(items);
  }
}

function withList(action) {
  return () => {
    const items = shoppingList();
    if (items.length === 0) status.textContent = 'Everything is ticked, so there is nothing to buy.';
    else action(items);
  };
}

if (shareBtn && copyBtn && document.querySelector('#recipe-content li.task-list-item')) {
  shareBtn.addEventListener('click', withList(share));
  copyBtn.addEventListener('click', withList(copy));
  shareBtn.hidden = !navigator.share;
  document.getElementById('shopping-list').hidden = false;
}
