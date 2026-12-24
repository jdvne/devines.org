// "Keep screen on" for cooking, with the Screen Wake Lock API. The button stays hidden without it.
const button = document.getElementById('keep-awake');
const status = document.getElementById('kitchen-status');

let wanted = false;
let lock = null;

function render() {
  button.setAttribute('aria-pressed', String(wanted));
  button.querySelector('[data-label]').textContent = wanted ? 'Screen stays on' : 'Keep screen on';
}

async function acquire() {
  if (lock) return;
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    // Turned off while the request was pending.
    if (!wanted) {
      sentinel.release();
      return;
    }
    lock = sentinel;
    sentinel.addEventListener('release', () => {
      if (lock !== sentinel) return;
      lock = null;
      // The browser drops the lock whenever the page is hidden; visibilitychange takes it back.
      // A release while the page is showing is the system's choice, so say so.
      if (document.visibilityState === 'visible') turnOff('The screen can turn off again.');
    });
  } catch {
    // Hidden before the request finished: try again once the page is back.
    if (document.visibilityState !== 'visible') return;
    turnOff('The screen can’t be kept on right now. Low battery or power saving can cause this.');
  }
}

function turnOff(message = '') {
  wanted = false;
  const held = lock;
  lock = null;
  held?.release();
  status.textContent = message;
  render();
}

if (button && 'wakeLock' in navigator) {
  button.hidden = false;
  button.addEventListener('click', () => {
    if (wanted) {
      turnOff();
      return;
    }
    wanted = true;
    status.textContent = '';
    render();
    acquire();
  });
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible') acquire();
  });
}
