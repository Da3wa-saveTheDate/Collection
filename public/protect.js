/**
 * Showcase protection for Ajwaa's own designs: a watermark over the page, and
 * no saving, dragging or long-pressing of its artwork. The design opens only
 * inside the gallery's preview, so a direct link leads there.
 *
 * `npm run protect` adds this to a design's <head>. Delete that whole
 * "ajwaa:protect" block from a customer's finished invitation.
 */
(function () {
  if (window.__ajwaaProtect) return;
  window.__ajwaaProtect = true;

  var home = new URL('.', document.currentScript.src);
  var inGallery = false;
  try { inGallery = window.top !== window.self && window.top.location.origin === location.origin; } catch { /* framed by another site */ }
  if (!inGallery) {
    var id = location.pathname.slice(home.pathname.length).split('/')[0];
    document.documentElement.style.display = 'none';
    location.replace(home.href + '?design=' + encodeURIComponent(id));
    return;
  }

  var ARTWORK = 'img, picture, video, canvas, svg';
  var watermark = new URL('watermark.svg', home).href;

  var style = document.createElement('style');
  style.textContent =
    'img, video, canvas { -webkit-user-drag: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }' +
    '#ajwaa-watermark { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; background: url("' + watermark + '"); }';
  document.head.appendChild(style);

  // Text fields keep their menu, so guests can still paste into the RSVP form.
  function isArtwork(event) {
    if (event.target.closest && event.target.closest('input, textarea, select')) return false;
    // Everything under the pointer, because artwork often sits beneath a text layer.
    return document.elementsFromPoint(event.clientX, event.clientY).some(function (element) { return element.closest(ARTWORK); });
  }
  document.addEventListener('contextmenu', function (event) { if (isArtwork(event)) event.preventDefault(); }, true);
  document.addEventListener('dragstart', function (event) {
    var target = event.target;
    if (target.closest && (target.closest(ARTWORK) || target.querySelector(ARTWORK))) event.preventDefault();
  }, true);

  function addWatermark() {
    var layer = document.createElement('div');
    layer.id = 'ajwaa-watermark';
    layer.setAttribute('aria-hidden', 'true');
    document.documentElement.appendChild(layer);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addWatermark);
  else addWatermark();
})();
