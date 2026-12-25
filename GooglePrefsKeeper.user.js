// ==UserScript==
// @name         Google Prefs Keeper
// @namespace    local.googleprefskeeper
// @version      1.0.0
// @description  Restores Google Search preferences while signed out.
// @match        https://www.google.com/*
// @run-at       document-end
// @noframes
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UltraFeed/GooglePrefsKeeper/master/GooglePrefsKeeper.user.js
// @downloadURL  https://raw.githubusercontent.com/UltraFeed/GooglePrefsKeeper/master/GooglePrefsKeeper.user.js
// ==/UserScript==

(async () => {
  'use strict';
  // Set any option to null to leave it unchanged.
  const settings = {
    theme: 'dark',           // dark, light, device
    personalization: false, // true / false
    safeSearch: 'off',      // off, blur, filter
    trending: null,         // Trending searches
    newWindow: null,        // Open results in a new window
    spokenAnswers: null,    // Spoken answers
    videoPreview: null,     // always, wifi, never
    language: null,         // 'ru', 'en'
    region: null,           // 'ZZ' current region, 'RU', 'US'
    resultLanguages: null,  // ['ru', 'en']
  };

  // Google internal protocol. Review these values when the site changes.
  const google = {
    main: '/preferences',
    languages: '/preferences?lang=1',
    save: '/setprefs',
    personal: '/history/optout',
    rpc: {
      path: '/history/_/SearchCustomizationUi/data/batchexecute',
      id: 'sJbKRe',
      buildKey: 'cfb2h',
      tokenKey: 'thykhd',
    },
    summary: '[jsname=jOfkMb] [data-value]',
    hiddenClass: 'l1ocT',
  };
  const prefs = {
    cs: ({ dark: '2', light: '1', device: '0' })[settings.theme] ?? null,
    safeui: ({ off: 'off', blur: 'images', filter: 'on' })[settings.safeSearch] ?? null,
    vpa: ({ always: '3', wifi: '2', never: '1' })[settings.videoPreview] ?? null,
    tis: settings.trending,
    newwindow: settings.newWindow,
    tts: settings.spokenAnswers,
    hl: settings.language,
    gl: settings.region,
    lr: settings.resultLanguages,
  };

  const path = location.pathname;
  if (self !== top || location.hostname !== 'www.google.com') return;
  const key = 'gpk.reload.v1';
  const warn = msg => console.warn('[Google Prefs Keeper]', msg);
  const opt = google.personal;
  const landing = /^\/(?:webhp|search|imghp|images|preferences|safesearch|advanced_search)?\/?$/;
  function read(url) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('GET', url);
      x.responseType = 'document';
      x.timeout = 12000;
      x.setRequestHeader('Cache-Control', 'no-cache');
      x.onload = () => x.status === 200 && x.response &&
        new URL(x.responseURL).pathname === url.split('?')[0]
        ? resolve(x.response) : reject(Error('Page unavailable ' + url));
      x.onerror = x.ontimeout = () => reject(Error('Network error ' + url));
      x.send();
    });
  }
  function state(doc) {
    const switches = doc.querySelectorAll('button[role=switch][aria-checked]');
    return switches.length === 1 ? switches[0] : null;
  }
  const want = settings.personalization;
  async function personalize(doc, want) {
    const rpc = google.rpc;
    let data;
    for (const script of doc.scripts) {
      const match = /(?:^|\s)window\.WIZ_global_data\s*=\s*(\{[\s\S]*?\})\s*;(?:\s*$|\s*window\.)/.exec(script.textContent);
      if (!match) continue;
      data = JSON.parse(match[1]);
      break;
    }
    const build = data?.[rpc.buildKey];
    const token = data?.[rpc.tokenKey];
    if (typeof build !== 'string' || !build || typeof token !== 'string' || !token) throw Error('Missing personalization parameters');
    const args = JSON.stringify([Number(want), doc.documentElement.lang.split('-')[0], build, token]);
    const body = new URLSearchParams({ 'f.req': JSON.stringify([[[rpc.id, args, null, 'generic']]]) });
    const query = new URLSearchParams({ rpcids: rpc.id, 'source-path': opt, rt: 'c' });
    const result = await fetch(rpc.path + '?' + query, {
      method: 'POST', headers: { 'X-Same-Domain': '1' }, body, redirect: 'error'
    });
    if (!result.ok) throw Error('Personalization request failed with status ' + result.status);
  }
  if (!landing.test(path) || (typeof want !== 'boolean' && !Object.values(prefs).some(v => v !== null))) return;
  const skip = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  if (skip === location.href && performance.getEntriesByType("navigation")[0]?.type === "reload") return;
  const start = location.href;
  let busy = false;
  const editing = () => { busy = true; };
  document.addEventListener('input', editing, { once: true, capture: true });
  const { main, languages: lang } = google;
  const languages = ['hl', 'gl', 'lr'].some(k => prefs[k] !== null);
  const doc = await read(main);
  if (!doc.querySelector('a[href*="accounts.google.com/ServiceLogin"]')) return;

  function inspect(page, languagePage) {
    const diff = {};
    const known = new Set();
    for (const [k, v] of Object.entries(prefs)) {
      if (v === null) continue;
      const row = k === 'safeui' ? page.querySelector('[data-nlurl^="/safesearch"]')
        : (languagePage || page).querySelector('[data-pid="' + k + '"]') ||
        page.querySelector('[data-pid="' + k + '"]');
      if (!row || row.matches('[aria-disabled=true],[disabled]')) continue;
      if (row.dataset.ui === 'cbx') {
        known.add(k);
        if (typeof v === 'boolean' && (row.getAttribute('aria-checked') === 'true') !== v)
          diff[k] = String(Number(v));
      } else if (k === 'lr') {
        const map = row.querySelector('[data-alllangmap]')?.dataset;
        if (!map?.selectedlangs || !map.displaylang || !Array.isArray(v)) continue;
        const names = new Map(map.alllangmap.split(';').map(pair => pair.split('|')));
        const codes = [...new Set([diff.hl ? 'lang_' + diff.hl : map.displaylang,
        ...v.map(code => 'lang_' + code)])];
        if (!codes.every(code => names.has(code))) continue;
        known.add(k);
        if (codes.map(code => names.get(code)).sort().join('|') !== map.selectedlangs.split('|').sort().join('|'))
          diff.lr = codes.join('|');
      } else {
        // Read native radio buttons first. Google uses a CSS class to hide inactive summary values.
        const radios = [...row.querySelectorAll('input[type=radio]')];
        const options = radios.length
          ? radios.map(input => input.labels?.[0]?.dataset.value)
          : [...row.querySelectorAll(google.summary)].map(el => el.dataset.value);
        const selected = radios.length
          ? radios.filter(input => input.checked).map(input => input.labels?.[0]?.dataset.value)
          : [...row.querySelectorAll(google.summary)]
            .filter(el => !el.classList.contains(google.hiddenClass)).map(el => el.dataset.value);
        if (selected.length !== 1 || !selected[0] || !options.includes(v)) continue;
        known.add(k);
        if (selected[0] !== v) diff[k] = v;
      }
    }
    return { diff, known };
  }
  const { diff } = inspect(doc, languages ? await read(lang) : null);
  let changed = false;
  if (Object.keys(diff).length) {
    const base = doc.querySelector('[data-spbu]')?.dataset.spbu;
    if (!base) return warn('Google settings form not found');
    const url = new URL(base, location.origin);
    if (url.origin !== location.origin || url.pathname !== google.save || !url.searchParams.has('sig')) return;
    for (const [k, v] of Object.entries(diff)) url.searchParams.set(k, v);
    url.searchParams.set('noredirect', '1');
    const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
    if (!response.ok) return warn('Save request failed with status ' + response.status);
    const remaining = inspect(await read(main), languages ? await read(lang) : null);
    const saved = k => remaining.known.has(k) && !(k in remaining.diff);
    const failed = Object.keys(diff).filter(k => !saved(k));
    if (failed.length) warn('Could not verify: ' + failed.join(', '));
    changed = Object.keys(diff).some(saved);
  }
  if (typeof want === 'boolean' && doc.querySelector('[data-nlurl^="' + opt + '"]')) {
    const personal = await read(opt);
    const button = state(personal);
    if (button && !button.disabled && button.getAttribute('aria-checked') === String(!want)) {
      await personalize(personal, want);
      if (state(await read(opt))?.getAttribute('aria-checked') === String(want)) changed = true;
      else warn('Personalization setting was not saved');
    }
  }
  if (changed && !busy && start === location.href) {
    sessionStorage.setItem(key, location.href);
    location.reload();
  }
})().catch(error => console.warn('[Google Prefs Keeper]', error.message));
