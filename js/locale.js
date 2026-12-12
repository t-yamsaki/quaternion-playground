/* Shared language preference. Storage may be unavailable in private browsing. */
(() => {
  const KEY = 'quaternion-playground.language';
  const valid = value => value === 'ja' || value === 'en';
  function read(storage, search = '') {
    const requested = new URLSearchParams(search).get('lang');
    if (valid(requested)) return requested;
    try { const saved = storage?.getItem(KEY); if (valid(saved)) return saved; } catch {}
    return 'ja';
  }
  function write(storage, language) {
    if (!valid(language)) return false;
    try { storage.setItem(KEY, language); return true; } catch { return false; }
  }
  function link(path, language) {
    const [base, query = ''] = path.split('?');
    const params = new URLSearchParams(query);
    params.set('lang', valid(language) ? language : 'ja');
    return `${base}?${params}`;
  }
  function apply(storage, language) {
    write(storage, language);
    document.documentElement.lang = language;
    // Also preserve the preference on reload when storage is denied.
    try {
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      history.replaceState(history.state, '', url);
    } catch {}
  }
  globalThis.QPLocale = { KEY, read, write, link, apply };
})();
