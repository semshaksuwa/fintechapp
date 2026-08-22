window.addEventListener('DOMContentLoaded', () => {
  if (typeof window.requireLogin === 'function') {
    window.requireLogin();
  }
  if (typeof window.loadHistory === 'function') {
    window.loadHistory();
  }
});
