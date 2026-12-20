
  const tabs = Array.from(document.querySelectorAll('.panel-tab'));
  const panels = Array.from(document.querySelectorAll('.report-panel'));
  function activatePanel(target) {
    tabs.forEach((tab) => {
      const active = tab.dataset.target === target;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panels.forEach((panel) => panel.classList.toggle('active', panel.id === target));
  }
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activatePanel(tab.dataset.target);
      history.replaceState(null, '', '#' + tab.dataset.target);
    });
  });
  const tocLinks = Array.from(document.querySelectorAll('.side-toc a[data-panel]'));
  const tocTargetPanel = Object.fromEntries(tocLinks.map((link) => [link.getAttribute('href').replace('#', ''), link.dataset.panel]));
  function jumpToSubpanel(targetId, panelId) {
    if (!targetId || !panelId) return;
    activatePanel(panelId);
    requestAnimationFrame(() => {
      const target = document.getElementById(targetId);
      if (target) target.scrollIntoView({ behavior:'smooth', block:'start' });
    });
  }
  tocLinks.forEach((link) => {
    link.addEventListener('click', (ev) => {
      ev.preventDefault();
      const targetId = link.getAttribute('href').replace('#', '');
      jumpToSubpanel(targetId, link.dataset.panel);
      history.replaceState(null, '', '#' + targetId);
    });
  });
  const initial = location.hash.replace('#', '');
  if (['overview', 'price', 'supply', 'demand', 'trade'].includes(initial)) activatePanel(initial);
  if (tocTargetPanel[initial]) jumpToSubpanel(initial, tocTargetPanel[initial]);
  function summaryStorageKey(card) {
    return 'power-dashboard-summary:' + (card.dataset.summaryKey || 'default');
  }
  function setSummaryStatus(card, text) {
    const status = card.querySelector('.editable-summary-status');
    if (status) status.textContent = text;
  }
  document.querySelectorAll('.editable-summary-card').forEach((card) => {
    const body = card.querySelector('.editable-summary-body');
    if (!body) return;
    const key = summaryStorageKey(card);
    const saved = localStorage.getItem(key);
    if (saved) {
      body.innerHTML = saved;
      setSummaryStatus(card, '已载入保存稿');
    }
    card.addEventListener('click', (ev) => {
      const button = ev.target.closest ? ev.target.closest('[data-summary-action]') : null;
      if (!button) return;
      const action = button.dataset.summaryAction;
      if (action === 'edit') {
        const enabled = body.getAttribute('contenteditable') === 'true';
        body.setAttribute('contenteditable', enabled ? 'false' : 'true');
        button.textContent = enabled ? '编辑' : '完成编辑';
        if (!enabled) {
          body.focus();
          setSummaryStatus(card, '编辑中');
        } else {
          setSummaryStatus(card, '待保存');
        }
      }
      if (action === 'save') {
        localStorage.setItem(key, body.innerHTML);
        body.setAttribute('contenteditable', 'false');
        const editButton = card.querySelector('[data-summary-action="edit"]');
        if (editButton) editButton.textContent = '编辑';
        setSummaryStatus(card, '已保存 ' + new Date().toLocaleTimeString('zh-CN', { hour12:false }));
      }
      if (action === 'reset') {
        if (!confirm('恢复为本次数据自动生成的汇总文字？')) return;
        localStorage.removeItem(key);
        body.innerHTML = body.dataset.defaultHtml || '';
        body.setAttribute('contenteditable', 'false');
        const editButton = card.querySelector('[data-summary-action="edit"]');
        if (editButton) editButton.textContent = '编辑';
        setSummaryStatus(card, '已恢复生成稿');
      }
      if (action === 'export') {
        const title = card.querySelector('.card-head h3')?.textContent || 'summary';
        const html = '<!doctype html><meta charset="utf-8"><title>' + title + '</title><body>' + body.innerHTML + '</body>';
        const blob = new Blob([html], { type:'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = '电力月报-汇总编辑稿.html';
        link.click();
        URL.revokeObjectURL(url);
        setSummaryStatus(card, '已导出');
      }
    });
  });
  const globalTip = document.getElementById('global-chart-tooltip');
  function showGlobalTip(ev, text) {
    if (!globalTip || !text) return;
    const rawText = String(text).replace(/\r?\n/g, '\n').replace(/\\n/g, '\n');
    globalTip.innerHTML = rawText
      .split('\n')
      .map((line, idx) => {
        const safe = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return idx === 0 ? `<div class="tip-date">${safe}</div>` : `<div>${safe}</div>`;
      })
      .join('');
    globalTip.style.display = 'block';
    const margin = 16;
    const boxW = globalTip.offsetWidth || 240;
    const boxH = globalTip.offsetHeight || 90;
    let left = ev.clientX + 16;
    let top = ev.clientY - Math.min(40, boxH / 2);
    if (left + boxW + margin > window.innerWidth) left = ev.clientX - boxW - 16;
    if (top + boxH + margin > window.innerHeight) top = window.innerHeight - boxH - margin;
    if (top < margin) top = margin;
    globalTip.style.left = left + 'px';
    globalTip.style.top = top + 'px';
  }
  document.addEventListener('mousemove', (ev) => {
    const target = ev.target.closest ? ev.target.closest('.chart-point[data-tip]') : null;
    if (!target) {
      if (globalTip) globalTip.style.display = 'none';
      return;
    }
    showGlobalTip(ev, target.dataset.tip);
  });
  document.addEventListener('touchstart', (ev) => {
    const target = ev.target.closest ? ev.target.closest('.chart-point[data-tip]') : null;
    const touch = ev.touches && ev.touches[0];
    if (target && touch) showGlobalTip(touch, target.dataset.tip);
  }, { passive:true });
  document.addEventListener('touchmove', (ev) => {
    const target = ev.target.closest ? ev.target.closest('.chart-point[data-tip]') : null;
    const touch = ev.touches && ev.touches[0];
    if (target && touch) showGlobalTip(touch, target.dataset.tip);
  }, { passive:true });
  document.addEventListener('mouseleave', () => {
    if (globalTip) globalTip.style.display = 'none';
  });
