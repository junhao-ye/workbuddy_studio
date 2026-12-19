// Shared by static pages. OpenCC.js 1.4.2 is bundled locally for file:// use.
(() => {
  'use strict';
  if (!window.OpenCC) return;
  const key = 'workbuddy.workshop.language';
  const valid = value => value === 'zh-Hant' || value === 'zh-Hans';
  const requested = new URL(location.href).searchParams.get('lang');
  const read = () => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  let preference = valid(requested) ? requested : read();
  let language;
  const fallback = /^zh-(?:Hant|TW|HK|MO)/i.test(navigator.language) ? 'zh-Hant' : 'zh-Hans';
  let simplify, traditional;
  function toSimplified(text) {
    simplify ??= OpenCC.Converter({from:'tw', to:'cn'});
    return simplify(text);
  }
  function toTraditional(text) {
    traditional ??= OpenCC.Converter({from:'cn', to:'tw'});
    return traditional(text);
  }
  // The underlying search indexes and transcript offsets stay in simplified Chinese.
  window.WorkshopChinese = {toSimplified};

  const cta = document.querySelector('.site-header .header-cta');
  const actions = document.createElement('div');
  actions.className = 'header-actions';
  const switcher = document.createElement('div');
  switcher.className = 'language-switch';
  switcher.setAttribute('role','group');
  switcher.setAttribute('translate','no');
  switcher.innerHTML = '<button type="button" lang="zh-Hant" aria-label="繁體中文" title="繁體中文">繁</button>' +
    '<button type="button" lang="zh-Hans" aria-label="简体中文" title="简体中文">简</button>';
  cta.before(actions);
  actions.append(switcher, cta);

  // Always render from the original, never from the previous conversion.
  // Remember each source until application code supplies new content.
  const originals = new WeakMap();
  const attributes = ['alt','title','placeholder','aria-label','aria-description','aria-valuetext'];
  const skip = 'script, style, noscript, template, textarea, [translate="no"], [contenteditable="true"]';
  const han = /[\u3400-\u9fff]/;
  function renderValue(node, name, current, sourceLang) {
    if (!current || !han.test(current)) return;
    let fields = originals.get(node);
    const last = fields?.[name];
    const source = current === last?.rendered ? last.source : current;
    let rendered = source;
    if (language !== sourceLang) {
      rendered = language === 'zh-Hant' ? toTraditional(source) : toSimplified(source);
    }
    if (rendered !== current) {
      if (!fields) originals.set(node, fields = {});
      fields[name] = {source, rendered};
      if (name === 'text') node.data = rendered;
      else node.setAttribute(name, rendered);
    } else if (last && last.rendered !== current) {
      delete fields[name];
    }
  }

  // Some browsers isolate localStorage per local file. Carry an explicit choice
  // through local HTML navigation without touching downloads or fragment links.
  let propagate = location.protocol === 'file:';
  function localLink(el) {
    const href = el.getAttribute('href');
    if (!propagate || !valid(preference) || !href || el.hasAttribute('download') ||
        !/^(?:\.\.?\/|[\w-])[^?#]*\.html(?:[?#]|$)/i.test(href)) return;
    const url = new URL(href,location.href);
    if (url.origin !== location.origin || url.searchParams.get('lang') === language) return;
    url.searchParams.set('lang',language);
    el.setAttribute('href',href.split(/[?#]/)[0] + url.search + url.hash);
  }

  function visit(node, sourceLang = 'zh-Hans') {
    if (node.nodeType === Node.TEXT_NODE) {
      renderValue(node, 'text', node.data, sourceLang);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;
    if (node.hasAttribute('data-zh-source')) sourceLang = node.getAttribute('data-zh-source');
    for (const name of attributes) {
      if (node.hasAttribute(name)) renderValue(node, name, node.getAttribute(name), sourceLang);
    }
    if (node.matches('meta[name="description"]')) renderValue(node,'content',node.content,sourceLang);
    if (node.localName === 'a') localLink(node);
    for (let child = node.firstChild; child; child = child.nextSibling) visit(child, sourceLang);
  }

  const observer = new MutationObserver(records => {
    // Skip our own attribute and text changes. A full redraw is only necessary
    // on language changes, not on every keystroke or practice question.
    observer.disconnect();
    try {
      const targets = new Set();
      for (const record of records) {
        if (record.type === 'childList') {
          for (const node of record.addedNodes) targets.add(node);
        } else targets.add(record.target);
      }
      for (const node of targets) {
        const parent = node.parentElement;
        if (!node.isConnected || !parent || parent.closest(skip)) continue;
        visit(node, parent.closest('[data-zh-source]')?.getAttribute('data-zh-source') || 'zh-Hans');
      }
    } finally { observe(); }
  });
  function observe() {
    observer.observe(document.documentElement, {
      childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:attributes
    });
  }
  function apply(next) {
    observer.disconnect();
    language = next;
    document.documentElement.lang = language;
    switcher.setAttribute('aria-label', language === 'zh-Hant' ? '切換中文顯示方式' : '切换中文显示方式');
    for (const button of switcher.children) button.setAttribute('aria-pressed',String(button.lang === language));
    try { visit(document.documentElement); } finally { observe(); }
  }
  function save(next) {
    preference = next;
    try { localStorage.setItem(key,next); } catch { propagate = true; }
  }
  switcher.addEventListener('click', event => {
    const choice = event.target.lang;
    if (!valid(choice)) return;
    save(choice);
    if (requested || propagate) {
      const url = new URL(location.href);
      url.searchParams.set('lang',choice);
      try { history.replaceState(history.state,'',url); } catch { /* local files may restrict URL updates */ }
    }
    apply(choice);
  });
  function sync() {
    const value = read();
    if (valid(value) && value !== language) {
      preference = value;
      apply(value);
    }
  }
  window.addEventListener('storage', event => { if (event.key === key) sync(); });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
  if (valid(requested)) save(requested);
  apply(valid(preference) ? preference : fallback);
})();
