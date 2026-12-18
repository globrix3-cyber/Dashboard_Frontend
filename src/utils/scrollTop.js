// Scroll the page to the top. Signed-in pages scroll inside the dashboard
// layout's <main class="gx-page-scroll">, not the window, so reset both.
export function scrollPageTop(behavior = 'auto') {
  window.scrollTo({ top: 0, behavior });
  document.querySelectorAll('.gx-page-scroll').forEach(el => el.scrollTo({ top: 0, behavior }));
}
