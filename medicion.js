// Medición de esta landing: un solo píxel, el suyo, y solo con permiso.
// Sin permiso no se carga nada de Meta. Fuera del dominio real (vistas previas)
// el aviso se ve, pero nunca se envía un evento.
(function () {
  'use strict';

  var PIXEL = '2250292459225991';
  var HOST = 'info.encorebiolabs.mx';
  var STORE = 'https://www.encorebiolabs.mx';
  var KEY = 'encore_landing_marketing_consent_v1';
  var started = false;
  var chosen = null; // Respaldo si el navegador no permite guardar la elección.

  function consent() {
    if (chosen) return chosen;
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  // La tienda necesita el identificador del clic para unir la compra con el anuncio.
  // Solo se agrega a los enlaces; nadie sale de la página sin hacer clic.
  function forwardClickId() {
    var fbclid = new URLSearchParams(location.search).get('fbclid');
    if (!fbclid || !/^[\w-]{1,500}$/.test(fbclid)) return;
    document.querySelectorAll('a[href^="' + STORE + '/"]').forEach(function (link) {
      var url = new URL(link.href);
      url.searchParams.set('fbclid', fbclid);
      link.href = url.toString();
    });
  }

  function startPixel() {
    if (location.protocol !== 'https:' || location.hostname !== HOST) return;
    if (started) { window.fbq('consent', 'grant'); return; }
    if (window.fbq) return;
    started = true;
    var fbq = window.fbq = window._fbq = function () {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
      else fbq.queue.push(arguments);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    fbq('set', 'autoConfig', false, PIXEL);
    fbq('init', PIXEL);
    fbq('consent', 'grant');
    fbq('trackSingle', PIXEL, 'PageView');
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
  }

  function stopPixel() {
    if (started) {
      // Si el script de Meta aún no termina de cargar, la visita pendiente se descarta.
      if (!window.fbq.callMethod) {
        window.fbq.queue = window.fbq.queue.filter(function (args) {
          return args[0] !== 'trackSingle' && !(args[0] === 'consent' && args[1] === 'grant');
        });
      }
      window.fbq('consent', 'revoke');
    }
    ['_fbp', '_fbc'].forEach(function (name) {
      ['', '; Domain=' + HOST, '; Domain=encorebiolabs.mx'].forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; Path=/' + domain + '; SameSite=Lax; Secure';
      });
    });
  }

  function choose(value) {
    chosen = value;
    try { localStorage.setItem(KEY, value); } catch (e) { /* Vale para esta visita. */ }
    document.getElementById('permiso').hidden = true;
    if (value === 'accepted') startPixel(); else stopPixel();
  }

  var notice = document.getElementById('permiso');
  notice.querySelector('[data-permiso="rechazar"]').addEventListener('click', function () { choose('declined'); });
  notice.querySelector('[data-permiso="aceptar"]').addEventListener('click', function () { choose('accepted'); });
  document.getElementById('preferencias').addEventListener('click', function () {
    notice.hidden = false;
    notice.querySelector('button').focus();
  });

  forwardClickId();
  if (consent() === 'accepted') startPixel();
  else if (consent() !== 'declined') notice.hidden = false;
})();
