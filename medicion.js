// Medición de jaimecasaseca.com con PostHog (servidor de la UE), igual que la landing de Adriano.
// Mide: visitas, de dónde vienen (utm_source del enlace), secciones que ven y cuánto tiempo,
// clics en botones, formulario paso a paso, leads, abandonos y página de gracias.
// Grabaciones de sesión con TODOS los campos tapados (no se ve lo que escriben).
(function () {
  var CLAVE = 'PON_AQUI_LA_CLAVE_DEL_PROYECTO';   // phc_... (clave pública del proyecto de PostHog)
  if (CLAVE.indexOf('phc_') !== 0) { window.posthog = { capture: function () {}, identify: function () {} }; return; }

  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  posthog.init(CLAVE, {
    api_host: 'https://eu.i.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: true,
    autocapture: true,
    persistence: 'sessionStorage',           // sin cookies: solo dura mientras la pestaña está abierta
    session_recording: { maskAllInputs: true }
  });

  var pagina = location.pathname.indexOf('gracias') > -1 ? 'gracias' : 'landing';
  posthog.register({ pagina: pagina });

  // Secciones: cuáles ven y cuántos segundos pasan en cada una
  var NOMBRES = ['portada', 'lo_que_te_llevas', 'quien_soy', 'el_modelo', 'el_programa', 'tres_pasos', 'preguntas'];
  var tiempo = {}, visto = {}, activas = {}, ultimo = Date.now();
  function sumar() {
    var ahora = Date.now(), s = (ahora - ultimo) / 1000; ultimo = ahora;
    if (document.hidden) return;
    for (var k in activas) if (activas[k]) tiempo[k] = (tiempo[k] || 0) + s;
  }
  if (pagina === 'landing' && 'IntersectionObserver' in window) {
    var secs = document.querySelectorAll('body > section');
    var obs = new IntersectionObserver(function (es) {
      sumar();
      es.forEach(function (e) {
        var k = e.target.getAttribute('data-seccion');
        activas[k] = e.isIntersecting;
        if (e.isIntersecting && !visto[k]) { visto[k] = 1; posthog.capture('seccion_vista', { seccion: k }); }
      });
    }, { threshold: 0.35 });
    secs.forEach(function (s, i) { s.setAttribute('data-seccion', NOMBRES[i] || ('seccion_' + (i + 1))); obs.observe(s); });
    setInterval(sumar, 1000);
    addEventListener('pagehide', function () {
      sumar();
      var p = {}; for (var k in tiempo) p[k] = Math.round(tiempo[k]);
      posthog.capture('secciones_tiempo', p, { transport: 'sendBeacon' });
    });
  }

  // Botones de "Quiero mi acceso" (cuál de ellos pulsan)
  document.querySelectorAll('[onclick="abrir()"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = b.closest('section');
      posthog.capture('cta_click', { seccion: s ? s.getAttribute('data-seccion') : '' });
    });
  });

  // Formulario paso a paso
  var form = document.querySelector('#form form'), modal = document.getElementById('form');
  if (form && modal) {
    var empezado = false, ultimoPaso = 'abre', enviado = false;
    new MutationObserver(function () {
      if (!modal.hidden) { posthog.capture('form_view'); }
      else if (!enviado) { posthog.capture('form_abandon', { step_name: ultimoPaso }); }
    }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
    form.addEventListener('focusin', function () {
      if (!empezado) { empezado = true; posthog.capture('form_start'); }
    });
    ['nombre', 'telefono'].forEach(function (id) {
      var el = document.getElementById(id), hecho = false;
      if (el) el.addEventListener('change', function () {
        if (el.value.trim() && !hecho) { hecho = true; ultimoPaso = id; posthog.capture('form_step', { step_name: id }); }
      });
    });
    form.addEventListener('submit', function () {
      enviado = true;
      var d = Object.fromEntries(new FormData(form));
      var tel = ((d.prefijo || '') + (d.telefono || '')).replace(/[^\d+]/g, '');
      posthog.identify(tel, { nombre: d.nombre || '', telefono: tel });
      posthog.capture('generate_lead', { prefijo: d.prefijo || '' }, { transport: 'sendBeacon' });
    });
  }

  // Página de gracias: clic en Instagram
  document.querySelectorAll('a[href*="instagram.com"]').forEach(function (a) {
    a.addEventListener('click', function () { posthog.capture('instagram_click', { pagina: pagina }); });
  });
})();
