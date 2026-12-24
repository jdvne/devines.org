// Persists recipe checkbox state to localStorage so progress survives page reloads.
const STORAGE_KEY = `recipe-checks-${window.location.pathname}`;

const boxes = [...document.querySelectorAll('#recipe-content input[type="checkbox"]')];
const lineOf = (box) => box.closest('li');
const textOf = (box) => lineOf(box).textContent.replace(/\s+/g, ' ').trim();

function updateStatus() {
  const bar = document.getElementById('checks-bar');
  const status = document.getElementById('checks-status');
  if (!bar || !status) return;

  // Lines that belong to another variant are hidden and don't count.
  const shown = boxes.filter((box) => !lineOf(box).hidden);
  const checkedCount = shown.filter((box) => box.checked).length;
  bar.hidden = checkedCount === 0;
  status.textContent = `${checkedCount} of ${shown.length} ticked`;
}

// Saved by ingredient, so that editing a recipe doesn't move ticks to other lines.
function saveChecks() {
  const checks = {};
  boxes.forEach((box) => {
    if (box.checked) checks[textOf(box)] = true;
  });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checks));
  } catch {}
  updateStatus();
}

function loadChecks() {
  let checks = {};
  try {
    checks = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {}
  boxes.forEach((box) => {
    box.checked = checks[textOf(box)] ?? false;
  });
}

boxes.forEach((box) => {
  box.disabled = false;
  box.setAttribute('aria-label', textOf(box));
  box.addEventListener('change', saveChecks);
  // The whole line is the target: easier to hit with messy hands.
  lineOf(box).addEventListener('click', (event) => {
    if (event.target === box || event.target.closest('a')) return;
    if (window.getSelection()?.toString()) return;
    box.click();
  });
});

document.getElementById('reset-checks')?.addEventListener('click', () => {
  boxes.forEach((box) => {
    box.checked = false;
  });
  saveChecks();
});

document.addEventListener('recipe:variant', updateStatus);

loadChecks();
updateStatus();
