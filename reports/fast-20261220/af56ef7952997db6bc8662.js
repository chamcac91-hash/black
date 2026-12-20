(() => {
  const items = [...document.querySelectorAll('canvas.expansion-canvas')];
  const tip = document.createElement('div');
  tip.className='supply-chart-tip';document.body.appendChild(tip);
  const number = v => v == null ? '#N/A' : Number(v).toLocaleString('en-US',{maximumFractionDigits:3});
  function draw(canvas, hover=null){
    const d=canvas._supplyData ||= JSON.parse(canvas.dataset.chart);
    const hidden=canvas._hidden ||= new Set();
    const W=d.w||520,H=d.h||320,L=60,R=d.axes?(d.axes.length>2?160:75):20,T=30,B=45;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    canvas.width=W*ratio;canvas.height=H*ratio;
    const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);
    c.fillStyle='#fff';c.fillRect(0,0,W,H);c.font='12px "Microsoft YaHei",sans-serif';
    const ss=d.series.filter((s,i)=>!hidden.has(i));
    if(d.kind==='pie'){
      const sum=ss.reduce((n,s)=>n+(s.points[0]?.[1]||0),0),cx=W/2,cy=H/2,rad=Math.min(H*.37,W*.29);let angle=-Math.PI/2;const hits=[];
      ss.forEach(s=>{const value=s.points[0]?.[1];if(value==null||value<=0)return;const end=angle+2*Math.PI*value/sum;c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,rad,angle,end);c.closePath();c.fillStyle=s.color;c.fill();const a=(angle+end)/2;c.fillStyle='#fff';c.font='bold 13px "Microsoft YaHei",sans-serif';c.textAlign='center';if(value/sum>.04)c.fillText((value/sum*100).toFixed(1)+'%',cx+Math.cos(a)*rad*.68,cy+Math.sin(a)*rad*.68);hits.push({x:cx+Math.cos(a)*rad*.7,y:cy+Math.sin(a)*rad*.7,p:s.points[0],s,start:angle,end,share:value/sum*100});angle=end;});
      canvas._pie={cx,cy,rad};canvas._supplyHits=hits;return;
    }
    if(d.axes){
      const xx=v=>L+(W-L-R)*(v-d.xMin)/(d.xMax-d.xMin||1),hits=[];
      const ranges=d.axes.map((a,i)=>{const vv=ss.filter(s=>(s.axis||0)===i).flatMap(s=>s.points.filter(p=>p[1]!=null).map(p=>p[1]));let low=a.min??Math.min(...vv),high=a.max??Math.max(...vv);if(!vv.length){low=0;high=1;}const pad=(high-low||1)*.05;low=a.zero?0:low-pad;high+=pad;const rounding=a.round||10**Math.floor(Math.log10((high-low)/5||1));low=Math.floor(low/rounding)*rounding;high=Math.ceil(high/rounding)*rounding;if(high<=low)high=low+rounding;return {low,high,step:a.step||rounding};});
      const yy=(v,i)=>H-B-(H-T-B)*(v-ranges[i].low)/(ranges[i].high-ranges[i].low);
      ranges.forEach((a,i)=>{const ax=i===0?L:W-R+(i-1)*72;c.fillStyle=d.axes[i].color||'#667085';c.textAlign=i===0?'left':'right';c.font='12px "Microsoft YaHei",sans-serif';c.fillText(d.axes[i].unit,i===0?L:i===ranges.length-1?W-8:ax+40,18);c.textAlign=i===0?'right':'left';let step=a.step;if((a.high-a.low)/step>8)step*=Math.ceil((a.high-a.low)/step/8);for(let v=a.low;v<=a.high+step*.001;v+=step){const y=yy(v,i);if(i===0){c.strokeStyle='#e2e8f0';c.beginPath();c.moveTo(L,y);c.lineTo(W-R,y);c.stroke();}c.fillText(number(v),ax+(i===0?-7:8),y+4);}});
      c.textAlign='center';c.fillStyle='#667085';d.ticks.forEach(([v,t])=>c.fillText(t,xx(v),H-15));
      ss.forEach(s=>{const ai=s.axis||0;c.fillStyle=s.color;c.strokeStyle=s.color;c.lineWidth=s.width||1.6;c.beginPath();let started=false;const ps=s.points.filter(p=>p[1]!=null);ps.forEach(p=>{const x=xx(p[0]),y=yy(p[1],ai);if(s.kind==='bar'){const bw=s.barWidth||Math.max(1,Math.min(12,(W-L-R)/(d.xMax-d.xMin+1)*.72));c.fillRect(x-bw/2,y,bw,yy(0,ai)-y);}else{if(started)c.lineTo(x,y);else{c.moveTo(x,y);started=true;}}hits.push({x,y,p,s});});if(s.kind!=='bar')c.stroke();});
      canvas._supplyHits=hits;if(hover!=null){c.setLineDash([3,3]);c.strokeStyle='#667085';c.beginPath();c.moveTo(hover,T);c.lineTo(hover,H-B);c.stroke();c.setLineDash([]);}return;
    }
    const vv=ss.flatMap(s=>s.points.map(p=>p[1]).filter(v=>v!==null)).concat((d.band||[]).flatMap(p=>[p[1],p[2]]));
    let min=d.min ?? Math.min(0,...vv), max=d.max ?? Math.max(min+1,...vv);
    const step0=(max-min)/5,base=10**Math.floor(Math.log10(step0));
    const step=d.step||[1,2,2.5,5,10].map(a=>a*base).find(a=>a>=step0);
    if(d.min==null)min=Math.floor(min/step)*step;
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
    if(d.band?.length){c.fillStyle='rgba(160,166,174,.16)';c.strokeStyle='#ccd0d5';c.beginPath();d.band.forEach((p,i)=>i?c.lineTo(x(p[0]),y(p[2])):c.moveTo(x(p[0]),y(p[2])));[...d.band].reverse().forEach(p=>c.lineTo(x(p[0]),y(p[1])));c.closePath();c.fill();c.stroke();}
const bottoms={};
    const allxs=[...new Set(ss.flatMap(s=>s.points.map(p=>p[0])))].sort((a,b)=>a-b);
    const gap=Math.min(...allxs.slice(1).map((v,i)=>v-allxs[i]),d.xMax-d.xMin||1);
    const slot=Math.max(.6,(W-L-R)*gap/(d.xMax-d.xMin||1));
    ss.forEach((s,si)=>{
      c.strokeStyle=s.color;c.fillStyle=s.color;c.lineWidth=s.width||1.7;
      if(d.kind==='bar'||d.kind==='stacked'||d.kind==='grouped-bar'){
        const bw=Math.min(45,slot*.8)/(d.kind==='grouped-bar'?ss.length:1);
        s.points.filter(p=>p[1]!==null).forEach(p=>{
          const base=d.kind==='stacked'?(bottoms[p[0]]||0):0;
          const shift=d.kind==='grouped-bar'?(si-(ss.length-1)/2)*bw:0;
          c.fillRect(x(p[0])+shift-bw/2,y(base+p[1]),bw,y(base)-y(base+p[1]));
          bottoms[p[0]]=base+p[1];hits.push({x:x(p[0]),y:y(base+p[1]),p,s});
        });return;
      }
      c.setLineDash(s.dash||[]);c.beginPath();let started=false;
      s.points.filter(p=>p[1]!==null).forEach(p=>{
        if(started)c.lineTo(x(p[0]),y(p[1]));else{c.moveTo(x(p[0]),y(p[1]));started=true;}
        hits.push({x:x(p[0]),y:y(p[1]),p,s});
      });c.stroke();
      s.points.filter(p=>p[1]!==null).forEach(p=>{
        if(!s.noPoints&&(s.points.length<15||s.width>2)){c.beginPath();c.arc(x(p[0]),y(p[1]),s.width>2?2.8:1.8,0,Math.PI*2);c.fill();}
      });
    });
    c.setLineDash([]);canvas._supplyHits=hits;
    if(hover!==null){c.strokeStyle='#667085';c.setLineDash([3,3]);c.beginPath();c.moveTo(hover,T);c.lineTo(hover,H-B);c.stroke();c.setLineDash([]);}
  }
  items.forEach(canvas=>{
    const d=JSON.parse(canvas.dataset.chart);canvas._supplyData=d;
    canvas._hidden=new Set(d.series.map((s,i)=>s.defaultHidden?i:null).filter(i=>i!==null));
    const legend=canvas.parentNode.querySelector('.supply-legend');
    d.series.forEach((s,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent='● '+s.label;b.style.color=s.color;b.style.opacity=s.defaultHidden?'.3':'1';b.setAttribute('aria-pressed',String(!s.defaultHidden));
      b.onclick=()=>{const h=canvas._hidden ||=new Set();h.has(i)?h.delete(i):h.add(i);b.style.opacity=h.has(i)?'.3':'1';b.setAttribute('aria-pressed',String(!h.has(i)));draw(canvas);};legend.appendChild(b);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!canvas._supplyHits?.length)return;
      const rect=canvas.getBoundingClientRect(),xx=(e.clientX-rect.left)*(d.w||520)/rect.width,yy=(e.clientY-rect.top)*(d.h||320)/rect.height;
      let nearest;
      if(d.kind==='pie'){
        const {cx,cy,rad}=canvas._pie;if(Math.hypot(xx-cx,yy-cy)>rad){tip.style.display='none';return;}
        let angle=Math.atan2(yy-cy,xx-cx);if(angle< -Math.PI/2)angle+=Math.PI*2;
        nearest=canvas._supplyHits.find(h=>angle>=h.start&&angle<h.end)||canvas._supplyHits.at(-1);
      }else nearest=canvas._supplyHits.reduce((a,b)=>Math.abs(a.x-xx)<Math.abs(b.x-xx)?a:b);
      const selected=d.kind==='pie'?[nearest]:canvas._supplyHits.filter(h=>Math.abs(h.x-nearest.x)<.1);
      draw(canvas,nearest.x);
      tip.textContent=[d.title,...selected.map(h=>`${h.s.label}｜${h.p[2]}：${number(h.p[1])} ${h.s.unit||d.unit}${h.share!=null?'｜'+number(h.share)+'%':''}${h.p[3]!=null?'｜'+number(h.p[3])+' 万吨':''}`)].join('\n');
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
  window.overseasExpansionCharts={draw,items};
})();
