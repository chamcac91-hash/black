
    const tabs = Array.from(document.querySelectorAll('.panel-tab'));
    const panels = Array.from(document.querySelectorAll('.report-panel'));
    const tocLinks = Array.from(document.querySelectorAll('.side-toc a[data-panel]'));
    function activatePanel(target) {
      tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.target === target));
      panels.forEach(panel => panel.classList.toggle('active', panel.id === target));
      window.releaseOverseasHidden?.();
    }
    tabs.forEach(tab => tab.addEventListener('click', () => {
      activatePanel(tab.dataset.target);
      history.replaceState(null, '', '#' + tab.dataset.target);
    }));
    tocLinks.forEach(link => link.addEventListener('click', (event) => {
      event.preventDefault();
      const id = link.getAttribute('href').slice(1);
      activatePanel(link.dataset.panel);
      document.getElementById(id)?.scrollIntoView({behavior:'smooth', block:'start'});
      history.replaceState(null, '', '#' + id);
      tocLinks.forEach(a => a.classList.toggle('active', a === link));
    }));
    const initial = location.hash.replace('#', '');
    const initialLink = tocLinks.find(link => link.getAttribute('href') === '#' + initial);
    if (initialLink) {
      activatePanel(initialLink.dataset.panel);
      setTimeout(() => document.getElementById(initial)?.scrollIntoView({block:'start'}), 0);
    } else if (tabs.some(tab => tab.dataset.target === initial)) activatePanel(initial);
    document.querySelectorAll('.copy-table').forEach(button => button.addEventListener('click', () => {
      const table = button.closest('.subpanel').querySelector('table');
      const text = Array.from(table.rows).map(row => Array.from(row.cells).map(cell => cell.innerText.trim()).join('\t')).join('\n');
      navigator.clipboard?.writeText(text);
      button.textContent = '已复制';
      setTimeout(() => button.textContent = '复制表格', 1200);
    }));
    const editToolbar = document.getElementById('edit-toolbar');
    const modal = document.getElementById('image-modal');
    const modalImg = modal.querySelector('img');
    document.querySelectorAll('.image-zoom').forEach(btn => btn.addEventListener('click', () => {
      const embeddedImg = btn.querySelector('img');
      modalImg.src = embeddedImg?.currentSrc || embeddedImg?.src || btn.dataset.src;
      modal.classList.add('active');
    }));
    modal.querySelector('button').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', event => { if (event.target === modal) modal.classList.remove('active'); });
    const chartTip = document.getElementById('chart-tip');
    function fmtChartValue(value) {
      if (!Number.isFinite(value)) return '';
      if (Math.abs(value) >= 100) return value.toFixed(0);
      if (Math.abs(value) >= 10) return value.toFixed(1);
      return value.toFixed(2).replace(/\.00$/, '').replace(/0$/, '');
    }
    function fmtDisplayValue(value, format) {
      if (!Number.isFinite(value)) return '';
      if (format === 'percent') {
        const percentValue = value * 100;
        const label = Math.abs(percentValue - Math.round(percentValue)) < 1e-9 ? String(Math.round(percentValue)) : percentValue.toFixed(1).replace(/\.0$/, '');
        return `${label}%`;
      }
      return fmtChartValue(value);
    }
    function cleanTick(value, format) {
      if (format === 'percent') return `${Math.round(value * 100)}%`;
      return Math.abs(value - Math.round(value)) < 1e-9 ? String(Math.round(value)) : fmtChartValue(value);
    }
    function drawCanvasChart(canvas) {
      const data = JSON.parse(canvas.dataset.chart || '{}');
      const ctx = canvas.getContext('2d');
      const w = Number(canvas.dataset.logicalWidth || canvas.getAttribute('width')) || 760; canvas.dataset.logicalWidth = w;
      const h = Number(canvas.dataset.logicalHeight || canvas.getAttribute('height')) || 420; canvas.dataset.logicalHeight = h;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.aspectRatio = `${w} / ${h}`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const left = data.type === 'seasonal' ? 66 : 56;
      const top = data.type === 'seasonal' ? 34 : 30;
      const right = 24;
      const bottom = data.type === 'seasonal' ? 46 : 40;
      const pw = w - left - right;
      const ph = h - top - bottom;
      ctx.fillStyle = '#0b2f66';
      ctx.font = '800 16px "Times New Roman", KaiTi, STKaiti, SimKai, serif';
      ctx.fillText(data.title || '', left, 23);
      ctx.font = '13px "Times New Roman", KaiTi, STKaiti, SimKai, serif';
      ctx.strokeStyle = '#d7dce5';
      ctx.setLineDash([4, 4]);
      ctx.fillStyle = '#667085';
      const hoverPoints = [];
      if (data.type === 'timeline-bar') {
        const pairs = (data.pairs || []).filter(p => p[1] !== null && Number.isFinite(Number(p[1])));
        const start = Date.parse(data.dateStart), end = Date.parse(data.dateEnd);
        const span = Math.max(86400000, end-start);
        const xpos = d => left + pw * (Date.parse(d)-start) / span;
        [0,.2,.4,.6,.8,1].forEach(v => {
          const y=top+ph*(1-v);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();
          ctx.fillText(`${Math.round(v*100)}%`,left-44,y+4);
        });
        (data.xTicks || []).forEach(d=>{
          const x=xpos(d);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+ph);ctx.stroke();
          ctx.textAlign='center';ctx.fillText(d.slice(0,7),x,h-13);ctx.textAlign='left';
        });
        ctx.setLineDash([]);const barWidth=Math.max(1,pw/(span/86400000+1)*.82);
        pairs.forEach(p=>{
          const value=Number(p[1]),x=xpos(p[0]),y=top+ph*(1-value);
          ctx.fillStyle='#c9271c';ctx.fillRect(x-barWidth/2,y,barWidth,Math.max(1,top+ph-y));
          hoverPoints.push({type:'timeline-bar',date:p[0],value,format:'percent',x,y,title:data.title});
        });
        ctx.restore();canvas._hoverPoints=hoverPoints;return;
      }
      if (data.type === 'seasonal') {
        const mn = Number(data.axisMin);
        const mx = Number(data.axisMax);
        const valueFormat = data.valueFormat || '';
        const chartKind = data.chartKind || 'line';
        (data.ticks || []).slice().reverse().forEach(value => {
          const y = top + ph * (mx - value) / (mx - mn);
          ctx.beginPath();
          ctx.moveTo(left, y);
          ctx.lineTo(w - right, y);
          ctx.stroke();
          ctx.fillText(cleanTick(value, valueFormat), left - 54, y + 4);
        });
        if (mn < 0 && mx > 0) {
          const y0 = top + ph * mx / (mx - mn);
          ctx.save();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#475467';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(left, y0);
          ctx.lineTo(w - right, y0);
          ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = '#d7dce5';
          ctx.setLineDash([4, 4]);
        }
        [['1月',0], ['3月',59], ['5月',120], ['7月',181], ['9月',243], ['11月',304]].forEach(([label, day]) => {
          const x = left + pw * day / 364;
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, top + ph);
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillText(label, x, h - 18);
          ctx.textAlign = 'left';
        });
        ctx.setLineDash([]);
        if (data.plotClip) {ctx.save();ctx.beginPath();ctx.rect(left,top,pw,ph);ctx.clip();}
        const seriesList = data.series || [];
        seriesList.forEach((s, seriesIdx) => {
          const pts = (s.points || []).filter(p => p[2] !== null && p[2] !== '' && Number.isFinite(Number(p[2])));
          if (!pts.length) return;
          if (chartKind === 'bar') {
            const count = Math.max(1, seriesList.length);
            const slot = Math.max(3, Math.min(8, pw / 140));
            const barWidth = Math.max(2, slot * 0.78);
            const baseValue = Math.max(mn, Math.min(mx, 0));
            const baseY = top + ph * (mx - baseValue) / (mx - mn);
            ctx.fillStyle = s.color || '#0b2f66';
            pts.forEach(p => {
              const x = left + pw * Number(p[0]) / 364 + (seriesIdx - (count - 1) / 2) * slot;
              const rawValue = Number(p[2]);
              const cappedValue = Math.max(mn, Math.min(mx, rawValue));
              const y = top + ph * (mx - cappedValue) / (mx - mn);
              const barTop = Math.min(y, baseY);
              const barHeight = Math.max(1, Math.abs(baseY - y));
              ctx.globalAlpha = Number(s.year) === Number((seriesList[seriesList.length - 1] || {}).year) ? 0.9 : 0.45;
              ctx.fillRect(x - barWidth / 2, barTop, barWidth, barHeight);
              ctx.globalAlpha = 1;
              hoverPoints.push({type:'seasonal', year:s.year, date:p[1], value:rawValue, format:valueFormat, x, y, title:data.title});
            });
          } else {
            ctx.strokeStyle = s.color || '#0b2f66';
            ctx.lineWidth = Number(s.width) || 2.2;
            ctx.beginPath();
            pts.forEach((p, idx) => {
              const x = left + pw * Number(p[0]) / 364;
              const y = top + ph * (mx - Number(p[2])) / (mx - mn);
              if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              hoverPoints.push({type:'seasonal', year:s.year, date:p[1], value:Number(p[2]), format:valueFormat, x, y, title:data.title});
            });
            ctx.stroke();
            const last = pts[pts.length - 1];
            const lx = left + pw * Number(last[0]) / 364;
            const ly = top + ph * (mx - Number(last[2])) / (mx - mn);
            ctx.fillStyle = s.color || '#0b2f66';
            ctx.beginPath();
            ctx.arc(lx, ly, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        if (data.plotClip) ctx.restore();
        ctx.restore();
        if (data.latestAnnotation) {
          ctx.save();
          ctx.textAlign = 'right';
          ctx.fillStyle = data.latestAnnotation.color || '#e00000';
          ctx.font = '700 17px KaiTi, "Microsoft YaHei", sans-serif';
          ctx.fillText(data.latestAnnotation.text || '', w - right, top - 10);
          ctx.restore();
        }
      } else {
        const pairs = (data.pairs || []).filter(p => Number.isFinite(Number(p[1])));
        const vals = pairs.map(p => Number(p[1]));
        let mn = Math.min(...vals);
        let mx = Math.max(...vals);
        if (Math.abs(mx - mn) < 1e-9) { mn -= 1; mx += 1; }
        const pad = (mx - mn) * 0.08;
        mn -= pad; mx += pad;
        for (let t = 0; t < 5; t += 1) {
          const y = top + ph * t / 4;
          const val = mx - (mx - mn) * t / 4;
          ctx.beginPath();
          ctx.moveTo(left, y);
          ctx.lineTo(w - right, y);
          ctx.stroke();
          ctx.fillText(cleanTick(val), left - 42, y + 4);
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = data.color || '#0b2f66';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        pairs.forEach((p, idx) => {
          const x = left + pw * idx / Math.max(1, pairs.length - 1);
          const y = top + ph * (mx - Number(p[1])) / (mx - mn);
          if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          hoverPoints.push({type:'line', date:p[0], value:Number(p[1]), x, y, title:data.title});
        });
        ctx.stroke();
        ctx.fillStyle = data.color || '#0b2f66';
        const last = hoverPoints[hoverPoints.length - 1];
        if (last) {
          ctx.beginPath();
          ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#667085';
        if (pairs[0]) ctx.fillText(pairs[0][0], left, h - 10);
        if (pairs[pairs.length - 1]) {
          ctx.textAlign = 'right';
          ctx.fillText(pairs[pairs.length - 1][0], w - right, h - 10);
          ctx.textAlign = 'left';
        }
      }
      canvas._hoverPoints = hoverPoints;
    }
    function releaseChart(c) { c.width=1;c.height=1;c._hoverPoints=[];c.dataset.rendered='0'; }
    function renderChart(c) { if(c.dataset.rendered!=='1'){drawCanvasChart(c);c.dataset.rendered='1';} }
    const chartObserver = new IntersectionObserver(entries => entries.forEach(e => {
      if(e.isIntersecting) renderChart(e.target); else releaseChart(e.target);
    }), {rootMargin:'240px 0px'});
    window.releaseOverseasHidden = () => document.querySelectorAll('.report-panel:not(.active) canvas.chart-canvas[data-chart]').forEach(releaseChart);
    window.addEventListener('beforeprint',()=>document.querySelectorAll('canvas.chart-canvas[data-chart]').forEach(renderChart));
    window.addEventListener('afterprint',()=>{window.releaseOverseasHidden();document.querySelectorAll('canvas.chart-canvas[data-chart]').forEach(c=>{chartObserver.unobserve(c);chartObserver.observe(c);});});
    function bindCanvasCharts(root = document) {
      root.querySelectorAll('.chart-canvas:not([data-rendered])').forEach(canvas => {
        canvas.dataset.rendered = '0';
        chartObserver.observe(canvas);
        canvas.addEventListener('mousemove', event => {
          const rect = canvas.getBoundingClientRect();
          const w = Number(canvas.getAttribute('width')) || 620;
          const x = (event.clientX - rect.left) * w / rect.width;
          const points = canvas._hoverPoints || [];
          if (!points.length) return;
          if (points[0].type === 'seasonal') {
            const grouped = new Map();
            points.forEach(point => {
              if (!grouped.has(point.year)) grouped.set(point.year, []);
              grouped.get(point.year).push(point);
            });
            const years = Array.from(grouped.keys()).sort((a, b) => Number(b) - Number(a));
            const anchorYear = years[0];
            const anchorCandidates = grouped.get(anchorYear) || [];
            let anchor = anchorCandidates[0];
            anchorCandidates.forEach(point => {
              if (!anchor || Math.abs(point.x - x) < Math.abs(anchor.x - x)) anchor = point;
            });
            const anchorX = anchor ? anchor.x : x;
            const formatPointValue = point => {
              if (point.format === 'percent') {
                const pct = Math.abs(point.value) <= 1.5 ? point.value * 100 : point.value;
                return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1)}%`;
              }
              return fmtChartValue(point.value);
            };
            const lines = years.map(year => {
              const yearPoints = grouped.get(year) || [];
              let nearest = yearPoints[0];
              yearPoints.forEach(point => {
                if (!nearest || Math.abs(point.x - anchorX) < Math.abs(nearest.x - anchorX)) nearest = point;
              });
              return nearest ? `${nearest.year} ${nearest.date}：${formatPointValue(nearest)}` : '';
            }).filter(Boolean);
            chartTip.textContent = [points[0].title || '', ...lines].filter(Boolean).join('\n');
          } else {
            let nearest = points[0];
            points.forEach(point => { if (Math.abs(point.x - x) < Math.abs(nearest.x - x)) nearest = point; });
            chartTip.textContent = `${nearest.title} ${nearest.date}：${fmtChartValue(nearest.value)}`;
          }
          chartTip.style.display = 'block';
          chartTip.style.left = Math.min(window.innerWidth - 340, event.clientX + 12) + 'px';
          chartTip.style.top = (event.clientY + 12) + 'px';
        });
        canvas.addEventListener('mouseleave', () => chartTip.style.display = 'none');
      });
    }
    function bindChartInteractions(root = document) {
      bindCanvasCharts(root);
      root.querySelectorAll('.hover-dot:not([data-bound])').forEach(dot => {
        dot.dataset.bound = '1';
        dot.addEventListener('mouseenter', () => {
          chartTip.textContent = dot.dataset.tip || '';
          chartTip.style.display = 'block';
        });
        dot.addEventListener('mousemove', event => {
          chartTip.style.left = Math.min(window.innerWidth - 280, event.clientX + 12) + 'px';
          chartTip.style.top = (event.clientY + 12) + 'px';
        });
        dot.addEventListener('mouseleave', () => chartTip.style.display = 'none');
      });
      root.querySelectorAll('.seasonal-hover-zone:not([data-bound])').forEach(zone => {
        zone.dataset.bound = '1';
        zone.addEventListener('mousemove', event => {
          const svg = zone.closest('svg');
          const guide = svg?.querySelector('.seasonal-guide');
          const rect = svg.getBoundingClientRect();
          const viewBox = svg.viewBox.baseVal;
          const x = (event.clientX - rect.left) * viewBox.width / rect.width;
          if (guide) {
            guide.setAttribute('x1', x.toFixed(1));
            guide.setAttribute('x2', x.toFixed(1));
            guide.style.display = 'block';
          }
          const points = zone._points || (zone._points = JSON.parse(zone.dataset.points || '[]'));
          const byYear = new Map();
          points.forEach(point => {
            const prev = byYear.get(point.year);
            if (!prev || Math.abs(point.x - x) < Math.abs(prev.x - x)) byYear.set(point.year, point);
          });
          const lines = Array.from(byYear.values())
            .sort((a, b) => Number(b.year) - Number(a.year))
            .map(point => `${point.year} ${point.date}：${point.value}`);
          chartTip.textContent = [zone.dataset.title || '', ...lines].filter(Boolean).join('\n');
          chartTip.style.display = 'block';
          chartTip.style.left = Math.min(window.innerWidth - 340, event.clientX + 12) + 'px';
          chartTip.style.top = (event.clientY + 12) + 'px';
        });
        zone.addEventListener('mouseleave', () => {
          const guide = zone.closest('svg')?.querySelector('.seasonal-guide');
          if (guide) guide.style.display = 'none';
          chartTip.style.display = 'none';
        });
      });
    }
    bindChartInteractions();
  