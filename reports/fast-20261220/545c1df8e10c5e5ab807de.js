
(() => {
const root=document.getElementById('hydro-data'); if(!root)return;
const data=JSON.parse(root.textContent), station=document.getElementById('hydro-station'), mode=document.getElementById('hydro-mode');
const years=[...new Set(data.dates.map(d=>d.slice(0,4)))], colors=['#98a4b8','#41a5d9','#152e5f','#cb352d'];
const controls=document.getElementById('hydro-years');
years.forEach((y,i)=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=true;c.value=y;l.style.color=colors[i%4];l.append(c,document.createTextNode(y));controls.append(l);c.addEventListener('change',draw);});
const plots=[...document.querySelectorAll('.hydro-plot')];
function draw(){
const selected=new Set([...controls.querySelectorAll('input:checked')].map(c=>c.value));
plots.forEach(plot=>{
 const canvas=plot.querySelector('canvas[aria-label]');if(!canvas)return;
 const w=canvas.clientWidth,h=290;if(w<30)return;
 const scale=devicePixelRatio||1;canvas.width=w*scale;canvas.height=h*scale;const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
 const metric=plot.querySelector('h4').textContent,s=data.series.find(s=>s.station===station.value&&s.metric===metric);
 ctx.font='12px "Times New Roman",serif';ctx.fillStyle='#555';
 if(!s){ctx.fillText('源表未提供该指标',50,100);plot._lines=[];return;}
 const seasonal=mode.value==='season',start=Math.max(0,data.dates.length-90),lines=[];
 (seasonal?years:['近90天']).forEach((year,i)=>{
  if(seasonal&&!selected.has(year))return;
  const points=[];data.dates.forEach((date,j)=>{if(seasonal?date.slice(0,4)!==year:j<start)return;
   const x=seasonal?(Date.parse('2000-'+date.slice(5))-Date.UTC(2000,0,1))/86400000:j-start;
   points.push({x,y:s.values[j],date});});lines.push({name:year,color:seasonal?colors[i%4]:'#cb352d',points});
 });
 const vals=lines.flatMap(l=>l.points.map(p=>p.y)).filter(v=>v!==null);
 if(!vals.length){ctx.fillText('当前选择无有效观测',50,100);plot._lines=[];return;}
 let lo=Math.min(...vals),hi=Math.max(...vals),step=Math.max(metric.includes('水位')?5:10,Math.pow(10,Math.floor(Math.log10(Math.max(hi-lo,1)/4))));
 while((hi-lo)/step>6)step*=2;
 lo=Math.floor((lo-step*.2)/step)*step;hi=Math.ceil((hi+step*.2)/step)*step;
 const left=58,right=w-14,top=24,bottom=253,maxX=seasonal?365:data.dates.length-start-1;
 const px=x=>left+x/Math.max(1,maxX)*(right-left),py=y=>bottom-(y-lo)/(hi-lo)*(bottom-top);
 ctx.fillText(s.unit,4,14);ctx.fillText('最新 '+(s.latest_date||'#N/A'),Math.max(left,w-145),14);
 for(let y=lo;y<=hi+step*.01;y+=step){ctx.strokeStyle=y===0?'#888':'#e4e8ef';ctx.beginPath();ctx.moveTo(left,py(y));ctx.lineTo(right,py(y));ctx.stroke();ctx.fillStyle='#555';ctx.textAlign='right';ctx.fillText(y.toLocaleString(),left-6,py(y)+4);}
 ctx.textAlign='center';for(let i=0;i<=5;i++){const month=1+i*2;let x=seasonal?(Date.UTC(2000,month-1,1)-Date.UTC(2000,0,1))/86400000:maxX*i/5;ctx.fillText(seasonal?month+'月':data.dates[start+Math.round(x)].slice(5),px(x),275);}
 lines.forEach(l=>{ctx.strokeStyle=l.color;ctx.lineWidth=2;ctx.beginPath();let prev=null;l.points.forEach(p=>{if(p.y===null){prev=null;return;}if(prev===null||p.x-prev>1)ctx.moveTo(px(p.x),py(p.y));else ctx.lineTo(px(p.x),py(p.y));prev=p.x;});ctx.stroke();});
 plot._lines=lines;plot._axis={left,right,maxX};
 });}
plots.forEach(plot=>{const canvas=plot.querySelector('canvas'),out=plot.querySelector('output');canvas.addEventListener('pointermove',e=>{if(!plot._lines?.length)return;const a=plot._axis,x=(e.clientX-canvas.getBoundingClientRect().left-a.left)/(a.right-a.left)*a.maxX;const texts=plot._lines.map(l=>{const p=l.points.reduce((best,p)=>!best||Math.abs(p.x-x)<Math.abs(best.x-x)?p:best,null);return p?`${p.date}: ${p.y===null?'#N/A':p.y.toLocaleString()}`:'';});out.textContent=texts.join('\n');out.style.display='block';});canvas.addEventListener('pointerleave',()=>out.style.display='none');});
station.addEventListener('change',draw);mode.addEventListener('change',draw);new ResizeObserver(draw).observe(plots[0]);draw();
})();
