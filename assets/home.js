(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('page-data').textContent);
  const normalize = text => text.normalize('NFKC').toLowerCase().trim();
  const aliases = new Map([
    ['分析数据','数据分析'], ['写周报','周报'], ['做周报','周报'], ['写报告','报告'],
    ['制作报表','报表'], ['做报表','报表'], ['做表格','表格'], ['做ppt','ppt'], ['制作ppt','ppt']
  ]);
  const words = text => normalize(window.WorkshopChinese?.toSimplified(text) ?? text)
    .split(/\s+/).filter(Boolean).map(t => aliases.get(t) || t);
  const matches = (row, terms) => terms.every(term => row.search.includes(term));
  const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const arrow = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';

  // Keep the full summaries searchable even though the cards are compact.
  const lessons = data.resources.map(x => ({
    ...x, group: 'learn', label: x.kind === 'course' ? '课程' : '实践',
    search: normalize([x.title, x.summary, x.length, ...x.tags].join(' '))
  }));
  const size = 6;
  let page = 1, expanded = false;
  let filtered = lessons;
  function renderPage() {
    const total = filtered.length;
    const start = expanded ? 0 : (page - 1) * size;
    const visible = expanded ? filtered : filtered.slice(start, start + size);
    $('resource-count').textContent = total ? `第 ${start + 1}–${start + visible.length} 条，共 ${total} 条` : '没有匹配的课程或实践';
    $('resource-grid').innerHTML = visible.map(x => `
      <a class="resource-card" href="${esc(x.url)}">
        <div class="card-top">
          <div class="card-pills"><span class="pill pill-${x.kind}">${x.label}</span>
          <span>${x.sourceType === 'video' ? '视频图解' : '图文课'}</span></div>
          <span>${esc(x.length)}</span>
        </div>
        <h3>${esc(x.title)}</h3>
        <div class="tag-row">${x.tags.slice(0, 3).map(tag => `<span>${esc(tag)}</span>`).join('')}</div>
        <span class="card-link">${arrow}</span>
      </a>`).join('') || '<div class="empty">换个关键词，或<button type="button" data-reset>重置筛选</button></div>';
    $('pager').hidden = total <= size;
    $('prev-page').disabled = page === 1;
    $('next-page').disabled = start + size >= total;
    $('page-number').textContent = `${page} / ${Math.ceil(total / size)}`;
    for (const id of ['prev-page', 'next-page', 'page-number']) $(id).hidden = expanded;
    $('expand-all').setAttribute('aria-expanded', String(expanded));
    $('expand-all').textContent = expanded ? '恢复分页' : '全部展开';
  }
  function moveToPage(n) {
    page = n;
    renderPage();
    document.querySelector('#resources h2').focus({preventScroll:true});
    $('resources').scrollIntoView();
  }
  $('prev-page').onclick = () => moveToPage(page - 1);
  $('next-page').onclick = () => moveToPage(page + 1);
  $('expand-all').onclick = () => { expanded = !expanded; moveToPage(1); };

  function filterLessons(kind, terms) {
    filtered = lessons.filter(x =>
      (kind === 'all' || kind === x.kind || kind === x.sourceType) && matches(x, terms));
    page = 1;
    expanded = false;
    renderPage();
  }
  const categories = $('solution-grid');
  const categoryToggle = $('expand-categories');
  function toggleCategories(expand, kind) {
    const links = categories.querySelectorAll('a');
    const label = kind === 'industry' ? '行业' : '岗位';
    links.forEach((a, i) => { a.hidden = !expand && i >= size; });
    categoryToggle.hidden = links.length <= size;
    categoryToggle.setAttribute('aria-expanded', String(expand));
    categoryToggle.textContent = expand ? '收起分类' : `查看全部 ${links.length} 个${label}`;
    categoryToggle.onclick = () => {
      toggleCategories(!expand, kind);
      if (expand) $('solutions').scrollIntoView();
      else links[size].focus();
    };
  }
  function filterCategories(kind, terms) {
    const list = kind === 'industry' ? data.industries : data.roles;
    const rows = list.filter(x => matches({search:normalize([x.title, ...x.examples].join(' '))}, terms));
    $('solution-count').textContent = terms.length ? `找到 ${rows.length} 个分类` : '';
    categories.innerHTML = rows.map(x => `
      <a class="solution-card" href="${esc(x.url)}">
        <div>
          <h3>${x.icon ? `<img src="${esc(x.icon)}" width="22" height="22" loading="lazy" alt="">` : ''}${esc(x.title)}</h3>
          <p>${esc(x.examples.join('、'))}</p>
        </div>
        <div class="count">${x.count}<small>个方案</small></div>
      </a>`).join('') || '<div class="empty">没有匹配的分类。<button type="button" data-reset>重置筛选</button></div>';
    toggleCategories(terms.length > 0, kind);
  }
  function bindFilter(name, attribute, render) {
    const input = $(name + '-search'), clear = $('clear-' + name);
    const tabs = [...document.querySelectorAll('[data-' + attribute + ']')];
    let current = tabs[0];
    function update() {
      for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab === current));
      clear.classList.toggle('show', !!input.value);
      render(current.dataset[attribute], words(input.value));
    }
    for (const tab of tabs) tab.onclick = () => { current = tab; update(); };
    input.addEventListener('input', update);
    clear.onclick = () => { input.value = ''; update(); input.focus(); };
    $(name + '-grid').addEventListener('click', e => {
      if (e.target.closest('[data-reset]')) { current = tabs[0]; clear.click(); }
    });
    update();
    input.closest('.toolbar').hidden = false;
  }
  bindFilter('resource', 'kind', filterLessons);
  bindFilter('solution', 'solution', filterCategories);

  // A local snapshot of solutions.html's sol-data keeps search working over file://.
  const catalog = [
    ...lessons,
    ...data.chapters.map((title, i) => ({
      title, label: '第 ' + (i + 1) + ' 章', group: 'chapter',
      url: $('chapters').children[i].getAttribute('href'), search: normalize('入门第一课 ' + title)
    })),
    ...JSON.parse($('solution-index').textContent).map(([title, url, keywords]) => ({
      title, url, label: '方案', group: 'solution',
      search: normalize(title + ' ' + keywords).replaceAll('幻灯片','幻灯片 ppt')
    })),
    {title: 'FDE 备考练习', label: '练习', group: 'learn', url: 'quiz.html', search: 'fde 备考练习 人工智能前沿部署工程师 刷题'}
  ];
  const panel = $('search-panel'), refine = $('refine'), query = $('query');
  const groups = [...panel.querySelectorAll('[data-group]')];
  let group = 'all';
  function search() {
    const terms = words(refine.value);
    const rows = catalog.filter(x => (group === 'all' || group === x.group) && matches(x, terms));
    // Give matches in titles priority over mentions buried in descriptions.
    const score = x => terms.filter(t => normalize(x.title).includes(t)).length;
    if (terms.length) rows.sort((a,b) => score(b) - score(a));
    for (const button of groups) button.setAttribute('aria-pressed', String(group === button.dataset.group));
    $('match-count').textContent = rows.length ? `共 ${rows.length} 条结果` : '没有找到结果，试试更短的关键词或切换到全部。';
    $('matches').innerHTML = rows.map(x => `<a href="${esc(x.url)}"><small>${x.label}</small><span>${esc(x.title)}</span>${arrow}</a>`).join('');
    $('matches').scrollTop = 0;
  }
  for (const button of groups) button.onclick = () => { group = button.dataset.group; search(); };
  refine.addEventListener('input', search);
  $('find').onsubmit = e => {
    e.preventDefault();
    group = 'all';
    refine.value = query.value.trim();
    search();
    panel.showModal();
    refine.focus();
  };
  panel.addEventListener('close', () => { query.value = refine.value; });
  panel.addEventListener('click', e => {
    if (e.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.close();
  });
  $('find').hidden = false;

  const links = [...document.querySelectorAll('.site-header .nav a')];
  const header = document.querySelector('.site-header');
  let currentSection;
  function trackSection() {
    const mark = header.offsetHeight + 48;
    const index = $('solutions').getBoundingClientRect().top <= mark ? 2
      : $('resources').getBoundingClientRect().top <= mark ? 1 : 0;
    if (index === currentSection) return;
    currentSection = index;
    links.forEach((a,i) => a.classList.toggle('active', i === index));
  }
  window.addEventListener('scroll', trackSection, {passive:true});
  window.addEventListener('resize', trackSection);
  trackSection();
})();
