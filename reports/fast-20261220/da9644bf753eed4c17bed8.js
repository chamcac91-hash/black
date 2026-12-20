(() => {
  'use strict';
  const cards=[...document.querySelectorAll('canvas.oce-interactive-canvas')];
  const tip=document.createElement('div');tip.id='oce-interactive-tooltip';
  tip.style.cssText='position:fixed;display:none;pointer-events:none;z-index:20020;max-width:440px;padding:12px 15px;background:#fff;border:1px solid #bac9dd;box-shadow:0 4px 18px #17345b22;white-space:pre-line;color:#17345b;font:14px "Times New Roman",KaiTi,serif;line-height:1.65';document.body.append(tip);
  function num(v,format='number') {
    if(v===null||v===undefined||!Number.isFinite(Number(v)))return '#N/A';
    if(format==='percent')return (v*100).toFixed(1)+'%';
    if(format==='percentPoints')return Number(v).toFixed(1)+'%';
    const a=Math.abs(v);if(a>0&&a<.001)return Number(v).toExponential(2);
    return Number(v).toLocaleString('en-US',{maximumFractionDigits:a<1?6:2});
  }
  function axis(g,range,L,T,PW,PH,format,right=false) {
    const [lo,hi]=range;g.font='13px "Times New Roman",serif';
    for(let k=0;k<=4;k++){
      const v=lo+(hi-lo)*k/4,y=T+PH-PH*k/4;
      if(!right){g.strokeStyle='#e0e6ef';g.setLineDash([3,3]);g.beginPath();g.moveTo(L,y);g.lineTo(L+PW,y);g.stroke();}
      g.fillStyle='#667085';g.textAlign=right?'left':'right';g.fillText(num(v,format),right?L+PW+8:L-8,y+4);
    }g.setLineDash([]);g.textAlign='left';
  }
  function draw(c) {
    const q=JSON.parse(c.dataset.chart),W=Number(c.dataset.logicalWidth),H=Number(c.dataset.logicalHeight),dpr=window.devicePixelRatio||1;
    c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    const quarterly=q.type==='seasonal',L=quarterly?58:74,R=quarterly?18:q.rightRange?76:32,T=20,B=quarterly?43:58,PW=W-L-R,PH=H-T-B;
    const y=(v,range=q.leftRange||[q.axisMin,q.axisMax])=>T+PH*(range[1]-v)/(range[1]-range[0]);
    c._oceGeometry={W,H,L,R,T,B,PW,PH};
    axis(g,q.leftRange||[q.axisMin,q.axisMax],L,T,PW,PH,q.leftFormat||'number');
    if(q.rightRange)axis(g,q.rightRange,L,T,PW,PH,'percentPoints',true);
    g.fillStyle='#667085';g.font='13px "Times New Roman",KaiTi,serif';g.fillText(q.unit==='比例'?'%':q.unit||'Mt',L,12);
    const hits=[],labels=[];
    if(quarterly){
      const x=quarter=>L+PW*(quarter-1)/3;
      g.textAlign='center';for(let k=1;k<=4;k++)g.fillText('Q'+k,x(k),H-16);g.textAlign='left';
      for(const series of q.series){
        const ps=series.points.filter(p=>p[2]!==null);g.strokeStyle=series.color;g.fillStyle=series.color;g.lineWidth=Number(series.width)||1.8;g.beginPath();
        ps.forEach((p,i)=>{const xx=x(p[0]),yy=y(p[2]);if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy);hits.push({x:xx,y:yy,quarter:p[0],year:series.year,date:p[3],value:p[2],name:String(series.year),color:series.color});});g.stroke();
        for(const p of ps){g.beginPath();g.arc(x(p[0]),y(p[2]),Number(series.year)===q.latestYear?3.8:2.1,0,Math.PI*2);g.fill();}
      }
    }else{
      const n=q.categories.length,slot=PW/n,x=i=>L+slot*(i+.5),bars=q.series.filter(s=>s.kind==='bar');
      g.font='13px "Times New Roman",KaiTi,serif';g.textAlign='center';q.categories.forEach((cat,i)=>g.fillText(cat.label,x(i),H-24));g.textAlign='left';
      for(const [j,series] of q.series.entries()){
        const range=series.axis==='right'?q.rightRange:q.leftRange;
        if(series.kind==='bar'){
          const bi=bars.indexOf(series),bw=Math.min(52,slot*.78/bars.length);
          series.values.forEach((v,i)=>{if(v===null)return;const xx=x(i)+(bi-(bars.length-1)/2)*bw,yy=y(v,range),base=y(Math.max(range[0],Math.min(range[1],0)),range);const color=(q.categories[i].partial&&series.partialColor)||series.color;g.fillStyle=color;g.globalAlpha=.8;g.fillRect(xx-bw*.45,Math.min(yy,base),bw*.9,Math.max(1,Math.abs(base-yy)));g.globalAlpha=1;if(i>=n-3)labels.push({text:v.toFixed(0),x:xx,y:yy-6,color});});
        }else{
          g.strokeStyle=series.color;g.fillStyle=series.color;g.lineWidth=2.3;g.beginPath();let pen=false;
          series.values.forEach((v,i)=>{if(v===null){pen=false;return;}const xx=x(i),yy=y(v,range);if(!pen)g.moveTo(xx,yy);else g.lineTo(xx,yy);pen=true;});
          if(series.kind==='area'){
            const valid=series.values.map((v,i)=>v===null?null:{i,v}).filter(Boolean);
            if(valid.length){g.lineTo(x(valid[valid.length-1].i),T+PH);g.lineTo(x(valid[0].i),T+PH);g.closePath();g.globalAlpha=.09;g.fill();g.globalAlpha=1;g.beginPath();valid.forEach((p,i)=>i?g.lineTo(x(p.i),y(p.v,range)):g.moveTo(x(p.i),y(p.v,range)));}
          }g.stroke();
          series.values.forEach((v,i)=>{if(v===null)return;g.beginPath();g.arc(x(i),y(v,range),3.1,0,Math.PI*2);g.fill();if(i>=n-3)labels.push({text:num(v,series.format),x:x(i),y:y(v,range)+(j%2?-12:19),color:series.color});});
        }
      }
      q.categories.forEach((category,i)=>hits.push({x:x(i),index:i,category}));
    }
    const occupied=[];g.font='bold 13px "Times New Roman",serif';
    for(const label of labels){
      const width=label.text.length*7.5+6;let selected;
      for(const offset of [0,-20,20,-40,40,-60,60]){
        const yy=Math.max(T+14,Math.min(T+PH-4,label.y+offset)),box={x:Math.max(L,Math.min(L+PW-width,label.x-width/2)),y:yy-13,w:width,h:17};
        if(!occupied.some(b=>box.x<b.x+b.w+2&&box.x+box.w+2>b.x&&box.y<b.y+b.h+2&&box.y+box.h+2>b.y)){selected=box;break;}
      }
      selected=selected||{x:label.x-width/2,y:label.y-13,w:width,h:17};occupied.push(selected);g.fillStyle='rgba(255,255,255,.94)';g.fillRect(selected.x,selected.y,selected.w,selected.h);g.fillStyle=label.color;g.textAlign='center';g.fillText(label.text,selected.x+selected.w/2,selected.y+13);
    }g.textAlign='left';c._oceLabelBoxes=occupied;
    c._oceHits=hits;c.dataset.oceRendered='1';
  }
  function release(c){c.width=1;c.height=1;c._oceHits=[];c.dataset.oceRendered='0';}
  function render(c){if(c.dataset.oceRendered!=='1')draw(c);}
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>e.isIntersecting?render(e.target):release(e.target)),{rootMargin:'240px 0px'});
  function show(c,e){
    const q=JSON.parse(c.dataset.chart),rect=c.getBoundingClientRect(),geo=c._oceGeometry,pos=e.touches?.[0]||e;
    if(!geo||!rect.width||!c._oceHits?.length)return;
    const px=(pos.clientX-rect.left)*geo.W/rect.width;if(px<geo.L||px>geo.W-geo.R){tip.style.display='none';return;}
    let lines=[q.title];
    if(q.type==='seasonal'){
      const quarter=Math.max(1,Math.min(4,Math.round((px-geo.L)/geo.PW*3)+1));lines.push('对应季度：Q'+quarter);
      for(const series of [...q.series].sort((a,b)=>b.year-a.year)){
        const p=series.points.find(p=>p[0]===quarter);
        lines.push(series.year+'Q'+quarter+'：'+(p?num(p[2])+' '+q.unit+'｜源季度标签 '+p[3]:'#N/A'));
      }
    }else{
      const hit=c._oceHits.reduce((a,b)=>Math.abs(a.x-px)<Math.abs(b.x-px)?a:b);lines.push(hit.category.label+(hit.category.partial?'（年内同季度累计）':'（全年）'));
      for(const series of q.series)lines.push(series.name+'：'+num(series.values[hit.index],series.format)+(series.format==='number'?' '+q.unit:''));
      if(hit.category.partial)lines.push('同比基期：'+hit.category.priorLabel+'；未将本年累计与上年全年比较。');
    }
    tip.textContent=lines.join('\n');tip.style.display='block';const tr=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-tr.width-8,pos.clientX+12))+'px';tip.style.top=Math.max(8,Math.min(innerHeight-tr.height-8,pos.clientY+12))+'px';
  }
  cards.forEach(c=>{observer.observe(c);c.addEventListener('mousemove',e=>show(c,e));c.addEventListener('touchstart',e=>show(c,e),{passive:true});c.addEventListener('touchmove',e=>show(c,e),{passive:true});c.addEventListener('mouseleave',()=>tip.style.display='none');});
  document.querySelectorAll('.panel-tab,.side-toc a[data-panel]').forEach(el=>el.addEventListener('click',()=>{tip.style.display='none';cards.filter(c=>!c.closest('.report-panel').classList.contains('active')).forEach(release);}));
  addEventListener('scroll',()=>tip.style.display='none',{capture:true,passive:true});addEventListener('resize',()=>tip.style.display='none');
  addEventListener('beforeprint',()=>cards.forEach(render));addEventListener('afterprint',()=>cards.forEach(c=>{observer.unobserve(c);observer.observe(c);}));
  window.OCEInteractive={draw,num};
})();
