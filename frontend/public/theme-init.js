// Chargé en <script> classique (bloquant) par index.html, avant le premier rendu.
// Fichier séparé et non script inline : la CSP (public/_headers) interdit l'inline.
;(function () {
  try {
    var raw = localStorage.getItem('omni-eye-theme')
    var pref = (raw && JSON.parse(raw).state.preference) || 'system'
    var dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    if (dark) {
      document.documentElement.classList.add('dark')
      document.querySelector('meta[name="theme-color"]').setAttribute('content', '#111827')
    }
  } catch (e) {}
})()
