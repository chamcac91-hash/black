(() => {
  const items = [...document.querySelectorAll('canvas.supply-data-canvas')];
  const tip = document.createElement('div');
  tip.className='supply-chart-tip';document.body.appendChild(tip);
  const number = v => v == null ? '#N/A' : Number(v).toLocaleString('en-US',{maximumFractionDigits:3});
  function draw(canvas, hover=null){
    const d=canvas._supplyData ||= JSON.parse(canvas.dataset.chart);
    const hidden=canvas._hidden ||= new Set();
    const W=520,H=320,L=57,R=20,T=25,B=40;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    canvas.width=W*ratio;canvas.height=H*ratio;
    const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);
    c.fillStyle='#fff';c.fillRect(0,0,W,H);c.font='12px "Microsoft YaHei",sans-serif';
    const ss=d.series.filter((s,i)=>!hidden.has(i));
    const vv=ss.flatMap(s=>s.points.map(p=>p[1]).filter(v=>v!==null));
    let min=d.min ?? Math.min(0,...vv), max=d.max ?? Math.max(min+1,...vv);
    const step0=(max-min)/5,base=10**Math.floor(Math.log10(step0));
    const step=[1,2,2.5,5,10].map(a=>a*base).find(a=>a>=step0);
    max=d.max ?? Math.ceil(max/step)*step;
    const x=v=>L+(W-L-R)*(v-d.xMin)/(d.xMax-d.xMin||1);
    const y=v=>H-B-(H-T-B)*(v-min)/(max-min);
    c.strokeStyle='#e2e8f0';c.fillStyle='#667085';
    for(let v=min;v<=max+step*.01;v+=step){
      c.beginPath();c.moveTo(L,y(v));c.lineTo(W-R,y(v));c.stroke();
      c.textAlign='right';c.fillText(number(v),L-7,y(v)+4);
    }
    c.textAlign='center';d.ticks.forEach(([v,t])=>c.fillText(t,x(v),H-15));
    c.textAlign='left';c.fillText(d.unit,L,T-10);
    const hits=[];
    const bottoms={};
    ss.forEach(s=>{
      c.strokeStyle=s.color;c.fillStyle=s.color;c.lineWidth=s.width||1.7;
      if(d.kind==='bar'||d.kind==='stacked'){
        const bw=Math.min(45,(W-L-R)/(d.ticks.length+1)*.65);
        s.points.filter(p=>p[1]!==null).forEach(p=>{
          const base=d.kind==='stacked'?(bottoms[p[0]]||0):0;
          c.fillRect(x(p[0])-bw/2,y(base+p[1]),bw,y(base)-y(base+p[1]));
          bottoms[p[0]]=base+p[1];hits.push({x:x(p[0]),y:y(base+p[1]),p,s});
        });return;
      }
      c.beginPath();let started=false;
      s.points.filter(p=>p[1]!==null).forEach(p=>{
        if(started)c.lineTo(x(p[0]),y(p[1]));else{c.moveTo(x(p[0]),y(p[1]));started=true;}
        hits.push({x:x(p[0]),y:y(p[1]),p,s});
      });c.stroke();
      s.points.filter(p=>p[1]!==null).forEach(p=>{
        if(s.points.length<15||s.width>2){c.beginPath();c.arc(x(p[0]),y(p[1]),s.width>2?2.8:1.8,0,Math.PI*2);c.fill();}
      });
    });
    canvas._supplyHits=hits;
    if(hover!==null){c.strokeStyle='#667085';c.setLineDash([3,3]);c.beginPath();c.moveTo(hover,T);c.lineTo(hover,H-B);c.stroke();c.setLineDash([]);}
  }
  items.forEach(canvas=>{
    const d=JSON.parse(canvas.dataset.chart);canvas._supplyData=d;
    const legend=canvas.parentNode.querySelector('.supply-legend');
    d.series.forEach((s,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent='● '+s.label;b.style.color=s.color;b.setAttribute('aria-pressed','true');
      b.onclick=()=>{const h=canvas._hidden ||=new Set();h.has(i)?h.delete(i):h.add(i);b.style.opacity=h.has(i)?'.3':'1';b.setAttribute('aria-pressed',String(!h.has(i)));draw(canvas);};legend.appendChild(b);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!canvas._supplyHits?.length)return;
      const rect=canvas.getBoundingClientRect(),xx=(e.clientX-rect.left)*520/rect.width;
      const nearest=canvas._supplyHits.reduce((a,b)=>Math.abs(a.x-xx)<Math.abs(b.x-xx)?a:b);
      const selected=canvas._supplyHits.filter(h=>Math.abs(h.x-nearest.x)<.1);
      draw(canvas,nearest.x);
      tip.textContent=[d.title,...selected.map(h=>`${h.s.label}｜${h.p[2]}：${number(h.p[1])} ${d.unit}${h.p[3]!=null?'｜'+number(h.p[3])+' 万吨':''}`)].join('\n');
      tip.style.display='block';tip.style.left=Math.max(8,Math.min(e.clientX+12,window.innerWidth-tip.offsetWidth-10))+'px';
      tip.style.top=Math.max(8,Math.min(e.clientY+12,window.innerHeight-tip.offsetHeight-10))+'px';
    });
    canvas.addEventListener('pointerleave',()=>{tip.style.display='none';draw(canvas);});
  });
  const visible=c=>!!c.getClientRects().length;
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
    if(e.isIntersecting&&visible(e.target))draw(e.target);
    else {e.target.width=1;e.target.height=1;}
  }),{rootMargin:'350px'});items.forEach(c=>observer.observe(c));
  new MutationObserver(()=>items.forEach(c=>{if(!visible(c)){c.width=1;c.height=1;}else if(c.width<2)observer.unobserve(c),observer.observe(c);})).observe(document.querySelector('main')||document.body,{attributes:true,subtree:true,attributeFilter:['class','hidden']});
  window.addEventListener('beforeprint',()=>items.forEach(c=>draw(c)));
  window.addEventListener('afterprint',()=>items.filter(c=>!visible(c)).forEach(c=>{c.width=1;c.height=1;}));
  window.supplyCountryCharts={draw,items};
})();
