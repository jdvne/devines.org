// Persists recipe checkbox state to localStorage so progress survives page reloads.
const STORAGE_KEY = `recipe-checks-${window.location.pathname}`;

function getCheckboxes() {
  return document.querySelectorAll('#recipe-content input[type="checkbox"]');
}

function updateStatus() {
  const bar = document.getElementById('checks-bar');
  const status = document.getElementById('checks-status');
  const boxes = getCheckboxes();
  if (!bar || !status || boxes.length === 0) return;

  const checkedCount = Array.from(boxes).filter((cb) => cb.checked).length;
  if (checkedCount === 0) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;
  status.textContent = `${checkedCount} of ${boxes.length} checked`;
}

function saveChecks() {
  const checks = {};
  getCheckboxes().forEach((cb, i) => {
    checks[i] = cb.checked;
  });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checks));
  } catch {}
  updateStatus();
}

function loadChecks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const checks = JSON.parse(saved);
    getCheckboxes().forEach((cb, i) => {
      cb.checked = checks[i] ?? false;
    });
  } catch {}
}

function init() {
  const boxes = getCheckboxes();
  boxes.forEach((cb) => {
    cb.removeAttribute('disabled');
    cb.addEventListener('change', saveChecks);
  });

  const resetBtn = document.getElementById('reset-checks');
  resetBtn?.addEventListener('click', () => {
    boxes.forEach((cb) => {
      cb.checked = false;
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    updateStatus();
  });

  loadChecks();
  updateStatus();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
