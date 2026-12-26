(function () {
  'use strict';

  var STORE_ORIGIN = 'https://www.encorebiolabs.mx';
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
  var CONSENT_KEY = 'encore_landing_consent';

  function meta(name) {
    return document.querySelector('meta[name="' + name + '"]').content;
  }

  /* Atribución: solo reescribe enlaces. Nadie sale de la página sin hacer clic. */

  function readAttribution() {
    var params = new URLSearchParams(location.search);
    var found = {};
    UTM.concat('fbclid').forEach(function (key) {
      var value = params.get(key);
      if (value && value.length <= 500) found[key] = value;
    });
    if (found.fbclid && !/^[\w-]+$/.test(found.fbclid)) delete found.fbclid;
    return found;
  }

  function carryAttribution(attribution) {
    var hasUtm = UTM.some(function (key) { return attribution[key]; });
    document.querySelectorAll('a[href]').forEach(function (link) {
      var url = new URL(link.href);
      var toStore = url.origin === STORE_ORIGIN;
      var toOtherPage = url.origin === location.origin && url.pathname !== location.pathname;
      if (!toStore && !toOtherPage) return;
      // Los UTM del anuncio sustituyen en bloque a los de la landing, sin mezclarse.
      if (hasUtm) UTM.forEach(function (key) { url.searchParams.delete(key); });
      Object.keys(attribution).forEach(function (key) { url.searchParams.set(key, attribution[key]); });
      link.href = url.toString();
    });
  }

  var attribution = readAttribution();
  if (Object.keys(attribution).length) carryAttribution(attribution);

  /* Medición: un solo Pixel, el de esta landing, y solo con permiso. */

  var pixelId = meta('landing-pixel');
  if (!pixelId) return;

  // Las vistas previas muestran el aviso, pero nunca envían eventos.
  var isLive = location.protocol === 'https:' && location.hostname === meta('landing-host');
  var isHome = document.body.dataset.page === 'home';
  var started = false;
  var sendServerCopy = null;
  var choice = null;
  try { choice = localStorage.getItem(CONSENT_KEY); } catch (e) { /* Se pregunta en cada visita. */ }

  function cookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? match[1] : undefined;
  }

  function track() {
    if (!isLive || !isHome || started) return;
    started = true;
    var eventId = crypto.randomUUID();
    var arrivedAt = Date.now();

    var fbq = window.fbq = window._fbq = function () {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
      else fbq.queue.push(arguments);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    // Sin autoConfig, Meta no registra clics ni otros eventos por su cuenta.
    fbq('set', 'autoConfig', false, pixelId);
    fbq('init', pixelId);
    fbq('trackSingle', pixelId, 'PageView', {}, { eventID: eventId });

    sendServerCopy = function () {
      sendServerCopy = null;
      fetch('/api/event', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_name: 'PageView',
          event_id: eventId,
          consent: true,
          fbp: cookie('_fbp'),
          fbc: cookie('_fbc') || (attribution.fbclid && 'fb.1.' + arrivedAt + '.' + attribution.fbclid)
        })
      }).catch(function () { /* La medición nunca interrumpe la visita. */ });
    };
    function flush() { if (sendServerCopy) sendServerCopy(); }

    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    // La espera da tiempo a que el Pixel cree la cookie _fbp.
    script.onload = function () { setTimeout(flush, 500); };
    script.onerror = flush;
    window.addEventListener('pagehide', flush);
    document.head.appendChild(script);
  }

  function withdraw() {
    sendServerCopy = null;
    if (window.fbq) window.fbq('consent', 'revoke');
    ['_fbp', '_fbc'].forEach(function (name) {
      ['', '; Domain=' + location.hostname].forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; Path=/' + domain;
      });
    });
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function askConsent() {
    if (document.querySelector('.consent')) return;
    var box = element('aside', 'consent');
    box.setAttribute('aria-label', 'Preferencias de publicidad');
    var text = element('p', '', 'Con tu permiso, usamos el Pixel de Meta para medir nuestros anuncios. Puedes ver todo sin aceptar. ');
    var link = element('a', '', 'Aviso de privacidad');
    link.href = '/privacidad' + (isHome ? location.search : '');
    text.appendChild(link);
    box.appendChild(text);
    var actions = element('div', 'consent-actions');
    [['Rechazar', 'declined'], ['Aceptar', 'accepted']].forEach(function (option) {
      var button = element('button', '', option[0]);
      button.type = 'button';
      button.addEventListener('click', function () {
        choice = option[1];
        try { localStorage.setItem(CONSENT_KEY, choice); } catch (e) { /* Vale para esta visita. */ }
        box.remove();
        if (choice === 'accepted') track(); else withdraw();
      });
      actions.appendChild(button);
    });
    box.appendChild(actions);
    document.body.appendChild(box);
  }

  var item = element('li');
  var preferences = element('button', 'link-button', 'Preferencias de publicidad');
  preferences.type = 'button';
  preferences.addEventListener('click', askConsent);
  item.appendChild(preferences);
  document.getElementById('enlaces-legales').appendChild(item);

  if (choice === 'accepted') track();
  else if (choice !== 'declined') askConsent();
})();
