// Pulls admin-editable homepage content (currently: hero banner image) from the backend
// so changes made in the admin dashboard show up for every visitor, with no redeploy needed.
// If the backend is unreachable, the page quietly keeps its built-in default image.
(function () {
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://REPLACE-WITH-YOUR-RENDER-URL.onrender.com';

  fetch(`${API_BASE}/api/settings`)
    .then((res) => (res.ok ? res.json() : {}))
    .then((settings) => {
      if (settings && settings.hero_image) {
        const img = document.querySelector('.campaign-collection-image');
        if (img) img.src = settings.hero_image;
      }
    })
    .catch(() => { /* backend not reachable yet - keep default image */ });
})();
