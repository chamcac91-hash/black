const chartTip=document.getElementById("chart-tip");function fmtChartValue(value) {
if (!Number.isFinite(value)) return '';
if (Math.abs(value) >= 100) return value.toFixed(0);
if (Math.abs(value) >= 10) return value.toFixed(1);
return value.toFixed(2).replace(/\.00$/, '').replace(/0$/, '');
}
function fmtDisplayValue(value, format) {
if (format === 'missing') return '#N/A';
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
// Display window only: preserve the complete data-chart and canonical history.
if (data.type === 'seasonal') {
const endYear = Number(data.displayYearEnd || 2026);
const startYear = Number(data.displayYearStart ?? (endYear - 4));
data.series = (data.series || []).filter(series => Number(series.year) >= startYear && Number(series.year) <= endYear);
canvas.dataset.visibleSeasonalYears = `${startYear}-${endYear}`;
const card = typeof canvas.closest === 'function' ? canvas.closest('.chart-card') : null;
if (card) card.querySelectorAll('.legend > span').forEach(item => {
const year = Number(item.textContent.trim());
if (Number.isInteger(year) && year >= 1900 && year <= 2200) {
const visible = year >= startYear && year <= endYear;
item.hidden = !visible;
item.style.display = visible ? '' : 'none';
}
});
}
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
const top = data.type === 'seasonal' ? 34 : (data.type === 'dated-line' && data.fontScale ? 68 : 30);
const right = 24;
const bottom = data.type === 'seasonal' ? 46 : 40;
const pw = w - left - right;
const ph = h - top - bottom;
ctx.fillStyle = '#0b2f66';
ctx.font = '800 ' + (16 * (data.fontScale || 1)) + 'px "Times New Roman", KaiTi, STKaiti, SimKai, serif';
if (data.type === 'dated-line' && data.fontScale) {
let line='',row=0;for (const ch of (data.title||'')) {if (ctx.measureText(line+ch).width>pw && line) {ctx.fillText(line,left,25+row*26);line='';row++;}line+=ch;}ctx.fillText(line,left,25+row*26);
} else {ctx.fillText(data.title || '', left, 23);}
ctx.font = (13 * (data.fontScale || 1)) + 'px "Times New Roman", KaiTi, STKaiti, SimKai, serif';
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
if (data.type === 'dated-line') {
const pairs=(data.pairs||[]).filter(p=>p[1]!==null&&Number.isFinite(Number(p[1])));
const a=Date.parse(pairs[0][0]),b=Date.parse(pairs[pairs.length-1][0]),mn=data.axisMin,mx=data.axisMax;
const xpos=d=>left+pw*(Date.parse(d)-a)/Math.max(86400000,b-a),ypos=v=>top+ph*(mx-v)/(mx-mn);
(data.ticks||[]).forEach(v=>{const y=ypos(v);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(cleanTick(v),left-45,y+4)});
for(let k=0;k<=4;k++){const t=a+(b-a)*k/4,x=xpos(new Date(t).toISOString().slice(0,10));ctx.textAlign='center';ctx.fillText(new Date(t).toISOString().slice(5,10).replace('-','/'),x,h-16)}ctx.textAlign='left';ctx.setLineDash([]);
ctx.strokeStyle=data.color||'#1f77b4';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=2.6;ctx.beginPath();
pairs.forEach((p,i)=>{const x=xpos(p[0]),y=ypos(Number(p[1]));i?ctx.lineTo(x,y):ctx.moveTo(x,y);hoverPoints.push({type:'line',date:p[0],value:Number(p[1]),x,y,title:data.title})});ctx.stroke();
pairs.forEach(p=>{ctx.beginPath();ctx.arc(xpos(p[0]),ypos(p[1]),2.1,0,Math.PI*2);ctx.fill()});const last=pairs[pairs.length-1];ctx.beginPath();ctx.arc(xpos(last[0]),ypos(last[1]),4,0,Math.PI*2);ctx.fill();ctx.textAlign='right';ctx.fillText(last[1].toFixed(0),w-right-6,ypos(last[1])-9);ctx.textAlign='left';canvas._hoverPoints=hoverPoints;return;
}
if (data.type === 'category-bar') {
const rows=data.categories||[],mn=data.axisMin,mx=data.axisMax,plotBottom=h-95,ch=plotBottom-top,step=pw/Math.max(1,rows.length),yp=v=>top+ch*(mx-v)/(mx-mn),zero=yp(0);
(data.ticks||[]).forEach(v=>{const y=yp(v);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(cleanTick(v),left-50,y+4)});ctx.setLineDash([]);ctx.strokeStyle='#143e75';ctx.beginPath();ctx.moveTo(left,zero);ctx.lineTo(w-right,zero);ctx.stroke();
rows.forEach((r,i)=>{const x=left+step*(i+.5),valid=r.value!==null&&Number.isFinite(Number(r.value)),v=valid?Number(r.value):null,y=valid?yp(v):zero;if(valid){ctx.fillStyle=v>=0?'#c00000':'#008000';ctx.fillRect(x-step*.29,Math.min(y,zero),step*.58,Math.max(1,Math.abs(y-zero)))}ctx.save();ctx.translate(x,plotBottom+18);ctx.rotate(-Math.PI/4);ctx.textAlign='right';ctx.fillStyle='#334155';ctx.fillText(r.category,0,0);ctx.restore();hoverPoints.push({type:'category-bar',title:data.title,date:r.category,value:v,format:valid?'':'missing',x,y})});canvas._hoverPoints=hoverPoints;return;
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
const gap = idx > 0 && data.maxGapDays && (Date.parse(p[1]) - Date.parse(pts[idx - 1][1])) / 86400000 > data.maxGapDays;
if (idx === 0 || gap) ctx.moveTo(x, y); else ctx.lineTo(x, y);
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

function bindCanvasCharts(root = document) {
root.querySelectorAll('.chart-canvas').forEach(canvas => {
        if (canvas._coalChartBound) return;
        canvas._coalChartBound = true;
canvas.dataset.rendered = '1';
        canvas.addEventListener('contextrestored', () => drawCanvasChart(canvas));
try { drawCanvasChart(canvas); } catch (error) { canvas._coalChartBound = false; console.error('Chart rendering failed', error); }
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
function activate(id){document.querySelectorAll('.report-panel').forEach(p=>p.classList.toggle('active',p.id===id));document.querySelectorAll('.panel-tab').forEach(b=>b.classList.toggle('active',b.dataset.target===id));}document.querySelectorAll('.panel-tab').forEach(b=>b.onclick=()=>activate(b.dataset.target));document.querySelectorAll('.side-toc a').forEach(a=>a.onclick=()=>activate(a.dataset.panel));bindCanvasCharts();