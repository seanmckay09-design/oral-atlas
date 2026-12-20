(() => {
  const params = new URLSearchParams(location.search);
  if (params.get('embed') === '1') return;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://cdn.counter.dev/script.js';
  script.dataset.id = 'e6fe2314-7869-4559-9d89-b43f55ae1da1';
  script.dataset.utcoffset = '0';
  document.head.appendChild(script);
})();
