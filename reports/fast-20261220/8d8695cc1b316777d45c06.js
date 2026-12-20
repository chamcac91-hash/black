
const {pages,headline,news,salesDetails,provinceCharts}=JSON.parse(document.querySelector("#data").textContent);
const periodColors=["#c92232","#063273","#287d60","#7ca3ce","#545c6a","#aab2bd","#ca769b","#826bb4"];
const categoryColors=["#2f5596","#6996bf","#a6cdee","#b9c2e3"];
const reportYear=Math.max(...headline.flatMap(item=>Object.keys(item.points).map(day=>Number(day.slice(0,4)))));
function periodColor(offset){
  return periodColors[Math.min(Math.max(0,offset),periodColors.length-1)];
}
const fmt = new Intl.NumberFormat("zh-CN",{maximumFractionDigits:2});
const num = value => fmt.format(value);
const last = points => Object.keys(points).at(-1);
function element(tag,parent,label,css){
  const node=document.createElement(tag);
  if(label!==undefined)node.textContent=label;
  if(css)node.className=css;
  parent.append(node);
  return node;
}
function change(points,date,lag){
  const anchor=new Date(date.slice(0,7)+"-01T00:00:00Z");
  anchor.setUTCMonth(anchor.getUTCMonth()-lag);
  const base = Object.keys(points).find(day=>day.startsWith(anchor.toISOString().slice(0,7)));
  return base&&points[base] ? (points[date]/points[base]-1)*100 : null;
}
const table=element("table",document.querySelector("#summary"));
const header=element("tr",element("thead",table));
const months=[...new Set(headline.flatMap(series=>Object.keys(series.points)))].sort().slice(-4);
document.querySelector("#report-period").textContent="月度主要指标更新至 "+months.at(-1).slice(0,7);
for(const name of ["指标","单位",...months.map(date=>date.slice(0,7)),"月环比","月同比","年度同比","累计同比","来源"]){
  element("th",header,name).scope="col";
}
function annualChange(points, period){
  const year=Number(period.slice(0,4))-(period.slice(5,7)==="12"?0:1);
  const sum=target=>{
    const values=Object.entries(points).filter(([date])=>date.startsWith(target+"-")).map(([,value])=>value);
    return values.length===12?values.reduce((total,value)=>total+value,0):null;
  };
  const current=sum(year),previous=sum(year-1);
  return current!==null&&previous?(current/previous-1)*100:null;
}
const body=element("tbody",table);
for(const series of headline){
  const date=months.at(-1);
  const row=element("tr",body);
  element("th",row,series.name).scope="row";
  element("td",row,series.unit);
  for(const month of months)element("td",row,Number.isFinite(series.points[month])?num(series.points[month]):"#N/A");
  const comparisons=[
    Number.isFinite(series.points[date])?change(series.points,date,1):null,
    Number.isFinite(series.points[date])?change(series.points,date,12):null,
    annualChange(series.points,date),
    Number.isFinite(series.cumulative?.[date])?change(series.cumulative,date,12):null,
  ];
  for(const value of comparisons)element("td",row,value===null?"#N/A":(value>0?"+":"")+num(value)+"%",value>0?"up":value<0?"down":"");
  element("td",row,series.source);
}
const nav=document.querySelector("#nav");
const tabs=document.querySelector("#tabs");
const sections=[["overview","汇总与行业要闻",[["market-summary","1.1 市场汇总"],["industry-news","1.2 行业要闻"]]],...pages,["sources","数据来源"]];
const links=[];
for (const [index,[id,title,groups]] of sections.entries()){
  const sidebar=element("a",nav,(index+1)+" "+title,"toc-level-1");
  const tab=element("a",tabs,title);
  for(const link of [sidebar,tab]){link.href="#"+id;links.push([link,id,id]);}
  for(const [target,title] of groups||[]){
    const level=title.split(" ")[0].split(".").length;
    const link=element("a",nav,title,level===3?"toc-level-3":"toc-level-2");
    link.href="#"+target;
    links.push([link,id,target]);
  }
}
for(const [market,date,title,description,outlet,url] of news){
  const card=element("article",document.querySelector("#news"),undefined,"card");
  element("p",card,market+" · "+date,"news-market");
  element("h3",card,title);
  element("p",card,description);
  const link=element("a",card,outlet);
  link.href=url;
  link.target="_blank";
  link.rel="noopener noreferrer";
}
function draw(canvas,traces,labels,unit,{zeroLine=false}={}){
  const width=canvas.clientWidth;
  if(!width)return;
  const height=canvas.clientHeight;
  const scale=devicePixelRatio||1;
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext("2d");ctx.scale(scale,scale);
  const values=traces.flatMap(t=>t.values).filter(Number.isFinite);
  const rangeLow=Math.min(0,...values);
  const peak=Math.max(0,...values);
  const zeroPadding=Math.max(peak-rangeLow,1)*.06;
  const low=zeroLine&&rangeLow===0?-zeroPadding:rangeLow;
  const high=peak===0?(zeroLine?zeroPadding:low===0?1:0):peak*1.05;
  const left=45, right=width-10, top=14, bottom=height-26;
  const x=i=>left+(right-left)*i/Math.max(labels.length-1,1);
  const y=v=>bottom-(bottom-top)*(v-low)/(high-low);
  ctx.font='12px "Times New Roman", "KaiTi", serif';ctx.fillStyle="#424242";
  for(let tick=0;tick<=4;tick++){
    const value=low+(high-low)*tick/4;
    if(zeroLine&&Math.abs(y(value)-y(0))<12)continue;
    ctx.beginPath();ctx.strokeStyle="#dae4ef";ctx.moveTo(left,y(value));ctx.lineTo(right,y(value));ctx.stroke();
    ctx.textAlign="right";ctx.fillText(num(Math.round(value*10)/10)+(unit==="%"?"%":""),left-4,y(value)+3,41);
  }
  if(zeroLine){
    ctx.beginPath();ctx.lineWidth=2.2;ctx.strokeStyle="#34475d";
    ctx.moveTo(left,y(0));ctx.lineTo(right,y(0));ctx.stroke();
    ctx.textAlign="right";ctx.fillText("0%",left-4,y(0)+3);
  }
  const chronological=labels.length>12&&labels.every(label=>/^\d{4}-\d{2}$/.test(label));
  const interval=width>=800?3:width>=330?6:12;
  const stride=labels.length>12?Math.ceil(labels.length/5):labels.length>6&&width<360?2:1;
  const lastIndex=labels.length-1;
  const lastWidth=ctx.measureText(labels[lastIndex]).width;
  ctx.textAlign="center";
  labels.forEach((label,i)=>{
    const tick=chronological?(i===0||(Number(label.slice(5))-1)%interval===0):i%stride===0;
    const lastGap=chronological?lastWidth+ctx.measureText(label).width/2+6:44;
    if(i===lastIndex||(tick&&x(lastIndex)-x(i)>lastGap&&(!chronological||i===0||x(i)-left>54))){
      ctx.textAlign=i===lastIndex?"right":chronological&&i===0?"left":"center";
      ctx.fillText(label,x(i),bottom+17);
    }
  });
  traces.forEach(trace=>{
    const color=trace.color;
    const newest=color===periodColor(0);
    ctx.setLineDash(trace.forecast?[6,4]:[]);
    ctx.beginPath();ctx.lineWidth=trace.lineWidth??(newest?2.8:1.5);ctx.strokeStyle=color;
    let connected=false;
    trace.values.forEach((value,i)=>{
      if(!Number.isFinite(value)){if(!trace.connectMissing)connected=false;return;}
      if(connected)ctx.lineTo(x(i),y(value));else ctx.moveTo(x(i),y(value));
      connected=true;
    });
    ctx.stroke();
    ctx.fillStyle=color;
    const first=trace.values.findIndex(Number.isFinite), last=trace.values.findLastIndex(Number.isFinite);
    trace.values.forEach((value,i)=>{
      if(Number.isFinite(value)&&(trace.connectMissing?i===first||i===last:
          !Number.isFinite(trace.values[i-1])||!Number.isFinite(trace.values[i+1]))){
        ctx.beginPath();ctx.arc(x(i),y(value),newest?2.6:1.7,0,Math.PI*2);ctx.fill();
      }
    });
  });
  ctx.setLineDash([]);
}
function plot(card,series){
  const comparison=series.comparison;
  const date=comparison?
    Object.keys(comparison[0].points).filter(day=>comparison.every(item=>day in item.points)).at(-1):
    last(series.points);
  const weekly=series.freq==="周度", scan=series.freq==="月内累计";
  const unit=series.unit;
  const cutoff=scan?date.slice(0,7)+"-01 至 "+date:weekly?date:date.slice(0,7);
  const latest=comparison?
    comparison.map((item,i)=>(i===0?"全国 ":"汽车制造业 ")+num(item.points[date])+"%").join(" · "):
    num(series.points[date])+" "+unit+(series.counts?"（"+series.counts[date]+"家）":"");
  element("p",card,series.source+" · "+cutoff+" · "+latest,"muted");
  const canvas=element("canvas",card);
  canvas.setAttribute("aria-label",series.name+"，单位"+unit);
  let labels,traces;
  if(comparison){
    const end=new Date(date.slice(0,7)+"-01T00:00:00Z");
    labels=Array.from({length:36},(_,index)=>
      new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()-35+index,1)).toISOString().slice(0,7));
    traces=comparison.map((item,index)=>{
      const values=new Map(Object.entries(item.points).map(([day,value])=>[day.slice(0,7),value]));
      return {label:index===0?"全国固定资产投资":"汽车制造业固定资产投资",
        color:categoryColors[index],connectMissing:true,values:labels.map(month=>values.get(month)??null)};
    });
  }else if(weekly){
    const dates=[];
    const end=new Date(date+"T00:00:00Z");
    for(let i=15;i>=0;i--)dates.push(new Date(+end-i*604800000).toISOString().slice(0,10));
    labels=dates.map(day=>day.slice(5));
    traces=[{label:"最近16周",color:periodColor(0),values:dates.map(day=>series.points[day]??null)}];
  }else if(scan){
    labels=Object.keys(series.points).map(day=>day.slice(5,7)+"/1–"+Number(day.slice(8)));
    traces=[{label:"月内累计",color:periodColor(0),values:Object.values(series.points)}];
  }else{
    labels=Array.from({length:12},(_,i)=>String(i+1));
    const byYear=new Map();
    for(const [day,value] of Object.entries(series.points)){
      const year=day.slice(0,4),month=Number(day.slice(5,7))-1;
      if(!byYear.has(year))byYear.set(year,Array(12).fill(null));
      byYear.get(year)[month]=value;
    }
    traces=Array.from(byYear,([label,values])=>({label,color:periodColor(reportYear-Number(label)),values}));
    const forecasts=new Map();
    for(const [day,value] of Object.entries(series.forecast||{})){
      if(day<=date||!Number.isFinite(value))continue;
      const year=day.slice(0,4),month=Number(day.slice(5,7))-1;
      if(!forecasts.has(year))forecasts.set(year,Array(12).fill(null));
      forecasts.get(year)[month]=value;
    }
    for(const [year,values] of forecasts){
      const first=values.findIndex(Number.isFinite);
      const previous=byYear.get(year)?.[first-1];
      if(Number.isFinite(previous))values[first-1]=previous;
      traces.push({label:year+"预测",color:periodColor(0),forecast:true,values});
    }
  }
  const legend=element("div",card,undefined,"legend");
  traces.forEach(trace=>{
    const item=element("span",legend);
    const key=element("i",item,undefined,trace.forecast?"key forecast":"key");
    key.style.setProperty("--series-color",trace.color);
    item.append(document.createTextNode(trace.label));
  });
  if(series.links){
    const sources=element("div",card,undefined,"chart-links");
    for(const [text,url] of series.links)element("a",sources,text).href=url;
  }
  canvas.addEventListener("pointermove",event=>{
    const x=event.clientX-canvas.getBoundingClientRect().left;
    const i=Math.max(0,Math.min(labels.length-1,Math.round((x-45)*(labels.length-1)/Math.max(canvas.clientWidth-55,1))));
    const sample=series.counts&&Object.keys(series.counts).find(day=>day.slice(5)===labels[i]);
    canvas.title=labels[i]+"\n"+traces.filter(t=>Number.isFinite(t.values[i])).map(t=>t.label+"  "+num(t.values[i])+" "+unit+
      (sample?"（"+series.counts[sample]+"家）":"")).join("\n");
  });
  const observer=new ResizeObserver(()=>draw(canvas,traces,labels,unit));
  observer.observe(canvas);
  return ()=>observer.disconnect();
}
function plotVolumeYtd(card,items,lastMonth){
  const signed=value=>(value>0?"+":"")+num(value)+"%";
  const end=new Date(lastMonth+"-01T00:00:00Z");
  const labels=Array.from({length:24},(_,i)=>
    new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()-23+i,1)).toISOString().slice(0,7));
  const colors=["#063273","#4c76af","#75a6cb","#536278","#287d60"];
  const traces=items.map(({name,volumeYtd},index)=>{
    const lookup=new Map(Object.entries(volumeYtd.rates).map(([day,value])=>[day.slice(0,7),value]));
    return {label:name,values:labels.map(month=>lookup.get(month)??null),color:colors[index],
            connectMissing:true,lineWidth:2};
  });
  let observer;
  if(traces.some(trace=>trace.values.some(Number.isFinite))){
    const canvas=element("canvas",card);
    canvas.setAttribute("aria-label","累计同比折线，0%轴加粗。"+items.map(item=>item.name).join("、"));
    canvas.addEventListener("pointermove",event=>{
      const x=event.clientX-canvas.getBoundingClientRect().left;
      const i=Math.max(0,Math.min(labels.length-1,Math.round((x-45)*(labels.length-1)/Math.max(canvas.clientWidth-55,1))));
      canvas.title=[labels[i],...traces.map(trace=>trace.label+"  "+
        (Number.isFinite(trace.values[i])?signed(trace.values[i]):"#N/A"))].join("\n");
    });
    observer=new ResizeObserver(()=>draw(canvas,traces,labels,"%",{zeroLine:true}));
    observer.observe(canvas);
  }
  const list=element("ul",card);
  items.forEach(({name,volumeYtd:data},index)=>{
    const row=element("li",list);
    const label=element("span",row);
    element("i",label,undefined,"key").style.setProperty("--series-color",colors[index]);
    label.append(name);
    const readout=element("span",row,undefined,"period-value");
    const rate=data.rates[data.date];
    readout.append(data.date.slice(0,7)+" · 累计 "+(Number.isFinite(data.value)?num(data.value)+" "+data.unit:"#N/A")+" · ");
    element("span",readout,Number.isFinite(rate)?signed(rate):"#N/A",
            Number.isFinite(rate)?rate<0?"down":rate>0?"up":"":"");
  });
  return ()=>observer?.disconnect();
}
function cumulativeCharts(panel,target,items){
  panel.replaceChildren();
  const volumes=[...new Map(items.filter(item=>item.volumeYtd&&!item.visual&&!item.ranking)
    .map(item=>[item.name,item])).values()];
  if(!volumes.length)return ()=>{};
  element("h4",panel,"年内累计与累计同比");
  const grid=element("div",panel,undefined,"volume-ytd-grid");
  const lastMonth=volumes.map(item=>item.volumeYtd.date).sort().at(-1).slice(0,7);
  let groups;
  if(target==="caam-production"){
    groups=[["整车、乘用车与商用车",volumes.slice(0,3)],["新能源、纯电与插混",volumes.slice(3)]];
  }else if(target==="sales"){
    groups=[["中汽协销量",volumes.filter(item=>item.source==="中国汽车工业协会")],
            ["乘联分会零售与批发",volumes.filter(item=>item.source.includes("乘联"))],
            ["重点车企销量",volumes.filter(item=>item.source!=="中国汽车工业协会"&&!item.source.includes("乘联"))]];
  }else{
    const groupSize=Math.ceil(volumes.length/Math.ceil(volumes.length/4));
    groups=Array.from({length:Math.ceil(volumes.length/groupSize)},(_,i)=>
      ["",volumes.slice(i*groupSize,(i+1)*groupSize)]);
  }
  const disposers=groups.filter(([,group])=>group.length).map(([title,group])=>{
    const card=element("article",grid,undefined,"card");
    if(title)element("h5",card,title);
    return plotVolumeYtd(card,group,lastMonth);
  });
  return ()=>disposers.forEach(dispose=>dispose());
}
function subsectionSummary(parent,items){
  const wrap=element("div",parent,undefined,"summary section-table");
  wrap.tabIndex=0;
  const summary=element("table",wrap);
  const records=[...new Map(items.flatMap(item=>item.variants||item.comparison||[item])
    .filter(item=>item.points).map(item=>[item.summaryLabel||item.name,item])).values()];
  const rankings=items.filter(item=>item.ranking);
  const dates=[...new Set(records.flatMap(item=>Object.keys(item.points)))].sort().slice(-4);
  const frequency=records[0]?.freq;
  const periodLabel=day=>frequency==="年度"?day.slice(0,4):frequency==="月度"?day.slice(0,7):frequency==="月内累计"?
      day.slice(0,7)+"-01 至 "+day:day;
  element("caption",summary,"数据汇总");
  const headers=element("tr",element("thead",summary));
  const columns=rankings.length?["指标","单位","观察期","排名或分组","数值","来源"]:
    ["指标","单位",...dates.map(periodLabel),"来源"];
  for(const label of columns)element("th",headers,label).scope="col";
  const body=element("tbody",summary);
  if(rankings.length){
    for(const item of rankings){
      for(const [label,value] of item.ranking){
        const row=element("tr",body);
        element("th",row,item.name).scope="row";
        for(const cell of [item.unit,item.date.slice(0,7),label,num(value),item.source])element("td",row,cell);
      }
    }
    return;
  }
  for(const item of records){
    const row=element("tr",body);
    element("th",row,item.summaryLabel||item.name).scope="row";
    element("td",row,item.unit);
    for(const date of dates){
      const value=item.points[date];
      const signedRate=item.unit==="%"&&item.name.includes("同比")&&Number.isFinite(value);
      const style=signedRate?(value>0?"up":value<0?"down":""):"";
      const sample=item.counts?.[date];
      element("td",row,Number.isFinite(value)?num(value)+(sample?"（"+sample+"家）":""):"#N/A",style);
    }
    element("td",row,item.source);
  }
}
function salesTable(parent,history){
  const dates=Object.keys(history);
  const toolbar=element("label",parent,"观察月份","sales-toolbar");
  const select=element("select",toolbar);
  select.setAttribute("aria-label","销量明细月份");
  for(const day of [...dates].reverse())element("option",select,day.slice(0,7)).value=day;
  const wrap=element("div",parent,undefined,"summary section-table sales-detail");
  wrap.tabIndex=0;
  function fill(){
    wrap.replaceChildren();
    const table=element("table",wrap);
    const selected=dates.indexOf(select.value);
    const columns=dates.slice(Math.max(0,selected-3),selected+1);
    const lookup=columns.map(date=>new Map(history[date]));
    const head=element("tr",element("thead",table));
    for(const label of ["名次","品牌／车系／地区",...columns.map(date=>date.slice(0,7))]){
      element("th",head,label).scope="col";
    }
    const body=element("tbody",table);
    history[select.value].forEach(([label],index)=>{
      const row=element("tr",body);
      element("th",row,String(index+1)).scope="row";
      element("td",row,label);
      for(const map of lookup)element("td",row,map.has(label)?num(map.get(label)):"#N/A");
    });
    wrap.scrollTop=0;
  }
  select.addEventListener("change",fill);
  fill();
}
function chartGrid(parent,items){
  const grid=element("div",parent,undefined,"grid");
  for(const item of items.filter(Boolean)){
    const card=element("article",grid,undefined,"card");
    element("h3",card,item.name);
    if(item.variants){
      const toolbar=element("label",card,"价格带","sales-toolbar");
      const select=element("select",toolbar);
      select.setAttribute("aria-label","价格带");
      item.variants.forEach((variant,i)=>{element("option",select,variant.name).value=String(i);});
      const chart=element("div",card);
      function update(){
        chart.replaceChildren();
        composition(chart,item.variants[Number(select.value)]);
      }
      select.addEventListener("change",update);
      update();
      continue;
    }
    if(item.visual){composition(card,item);continue;}
    if(!item.ranking){plot(card,item);continue;}
    element("p",card,item.source+" · "+item.date.slice(0,7)+" · "+item.unit,"muted");
    const maxValue=Math.max(...item.ranking.map(([,value])=>value),1);
    for(const [label,value] of item.ranking){
      const row=element("div",card,undefined,"rank");
      element("span",row,label);
      element("i",element("span",row)).style.width=100*value/maxValue+"%";
      element("span",row,num(value));
    }
  }
  return grid;
}
function composition(parent,item){
  const palette=categoryColors;
  const keys=item.comparison||[item];
  const available=[...new Set(keys.flatMap(series=>Object.keys(series.points)))].sort();
  const isShare=item.visual==="stack"||item.visual==="share"||item.visual==="donut";
  const complete=day=>keys.every(series=>Number.isFinite(series.points[day])&&series.points[day]>=0&&(!isShare||series.points[day]<=100));
  const valid=day=>complete(day)&&(item.visual!=="stack"&&item.visual!=="donut"||
    Math.abs(keys.reduce((sum,series)=>sum+series.points[day],0)-100)<=1);
  const latest=available.filter(valid).at(-1);
  if(!latest){element("p",parent,"#N/A","muted");return;}
  const name=series=>series.name.replace("占新能源批发","");
  function values(day){
    if(!valid(day))return [];
    const entries=keys.map((series,i)=>[name(series),series.points[day],palette[i]]);
    if(item.visual==="share")entries.push(["其余",Math.max(0,100-entries[0][1]),"#dcedf4"]);
    return entries;
  }
  const label=day=>item.freq==="年度"?day.slice(0,4):day.slice(0,7);
  element("p",parent,item.source+" · "+label(latest)+" · "+values(latest).filter(([n])=>n!=="其余")
    .map(([n,v])=>(keys.length===1?"":n+" ")+num(v)+" "+item.unit).join(" · "),"muted");
  if(item.visual==="donut"){
    let start=0;
    const entries=values(latest);
    const total=entries.reduce((sum,[,value])=>sum+value,0);
    const slices=entries.map(([,value,color])=>{
      const end=start+100*value/total;
      const slice=color+" "+start+"% "+end+"%";
      start=end;
      return slice;
    });
    const wheel=element("div",parent,undefined,"donut");
    wheel.style.background="conic-gradient("+slices.join(",")+")";
    wheel.setAttribute("role","img");
    wheel.setAttribute("aria-label",entries.map(([n,v])=>n+" "+num(v)+"%").join("，"));
  }else{
    const chartArea=element("div",parent);
    let yearPicker;
    if(isShare){
      const field=element("label",parent,"时间范围","sales-toolbar");
      parent.insertBefore(field,chartArea);
      yearPicker=element("select",field);
      element("option",yearPicker,"最近12个月").value="";
      for(const year of [...new Set(available.map(day=>day.slice(0,4)))].reverse()){
        element("option",yearPicker,year+"年").value=year;
      }
    }
    function drawBars(){
      chartArea.replaceChildren();
      let dates=available.slice(-12);
      if(isShare){
        const ending=yearPicker.value?new Date(Date.UTC(Number(yearPicker.value),11,1)):
          new Date(latest.slice(0,7)+"-01T00:00:00Z");
        dates=Array.from({length:12},(_,i)=>{
          const month=new Date(Date.UTC(ending.getUTCFullYear(),ending.getUTCMonth()-10+i,0));
          return month.toISOString().slice(0,10);
        });
      }
      const max=isShare?100:Math.max(1,...dates.flatMap(day=>values(day).map(([,value])=>value)));
      const graph=element("div",chartArea,undefined,"composition");
      graph.setAttribute("aria-label",item.name);
      const axis=element("div",graph,undefined,"bar-axis");
      for(const factor of [1,.75,.5,.25,0]){
        element("span",axis,num(Math.round(max*factor))+(isShare?"%":""));
      }
      const field=element("div",graph,undefined,"bar-field");
      for(const day of dates){
        const column=element("div",field,undefined,"bar-column");
        const stack=element("div",column,undefined,"bar-stack");
        const entries=values(day);
        const offset=item.freq==="年度"?Number(latest.slice(0,4))-Number(day.slice(0,4)):
          (Number(latest.slice(0,4))-Number(day.slice(0,4)))*12+Number(latest.slice(5,7))-Number(day.slice(5,7));
        column.style.setProperty("--period-color",periodColor(offset));
        if(day===latest&&entries.length)stack.dataset.current="true";
        stack.title=label(day)+" · "+(entries.length?entries.map(([n,v])=>n+" "+num(v)+item.unit).join(" / "):"#N/A");
        stack.setAttribute("role","img");
        stack.setAttribute("aria-label",stack.title);
        const heightBase=isShare&&item.visual==="stack"?entries.reduce((sum,[,value])=>sum+value,0):max;
        for(const [index,[,value,color]] of entries.entries()){
          const bar=element("span",stack);
          bar.style.height=(100*value/heightBase)+"%";
          bar.style.background=index===0&&item.visual==="bars"?periodColor(offset):color;
        }
        element("small",column,item.freq==="年度"?day.slice(0,4):day.slice(5,7));
      }
    }
    yearPicker?.addEventListener("change",drawBars);
    drawBars();
  }
  const legend=element("div",parent,undefined,"legend");
  for(const [label,value,color] of values(latest)){
    element("span",legend,"■ "+label+(item.visual==="donut"?" "+num(value)+"%":"")).style.color=color;
  }
  if(item.links){
    const references=element("div",parent,undefined,"chart-links");
    for(const [title,url] of item.links)element("a",references,title).href=url;
  }
}
for(const [id,title,groups] of pages){
  const section=element("section",document.querySelector("#chapters"));
  section.id=id;
  section.className="report-panel";
  element("h2",section,title,"section-heading");
  for(const [target,heading,note,items] of groups){
    const subsection=element("div",section,undefined,"subsection");
    subsection.id=target;
    element(heading.split(" ")[0].split(".").length===3?"h4":"h3",subsection,heading);
    if(note)element("p",subsection,note,"muted");
    const populated=items.filter(Boolean);
    if(populated.length){
      subsectionSummary(subsection,populated);
      if(salesDetails[target])salesTable(subsection,salesDetails[target]);
      const grid=chartGrid(subsection,populated);
      const cumulative=populated.some(item=>item.volumeYtd&&!item.visual&&!item.ranking)
        ?element("div",subsection,undefined,"volume-ytd"):null;
      if(target==="province-volume"&&provinceCharts.length){
        const card=element("article",grid,undefined,"card");
        const toolbar=element("label",card,"分省季节性","sales-toolbar");
        const select=element("select",toolbar);
        for(const [index,item] of provinceCharts.entries()){
          element("option",select,item.name.replace("汽车终端销量","")).value=String(index);
        }
        const panel=element("div",card);
        let dispose,disposeCumulative;
        function refresh(){
          dispose?.();
          disposeCumulative?.();
          panel.replaceChildren();
          const selected=provinceCharts[Number(select.value)];
          dispose=plot(panel,selected);
          if(cumulative)disposeCumulative=cumulativeCharts(cumulative,target,[...populated,selected]);
        }
        select.addEventListener("change",refresh);
        refresh();
      }else if(cumulative)cumulativeCharts(cumulative,target,populated);
    }
  }
}
const toggle=document.querySelector(".toc-toggle");
const sidebar=toggle.closest("aside");
function toggleDirectory(open){
  sidebar.classList.toggle("open",open);
  toggle.setAttribute("aria-expanded",String(open));
}
toggle.addEventListener("click",()=>toggleDirectory(!sidebar.classList.contains("open")));
new ResizeObserver(()=>document.documentElement.style.setProperty("--tab-height",tabs.offsetHeight+"px")).observe(tabs);
function showPanel(scroll){
  const requested=location.hash.slice(1);
  const [,active,target]=links.find(([, ,id])=>id===requested)||[null,"overview","overview"];
  for(const [id] of sections)document.getElementById(id).hidden=id!==active;
  for(const [link,id,destination] of links){
    const child=destination!==id;
    if(child)link.hidden=id!==active;
    const selected=child?destination===target:id===active;
    link.classList.toggle("active",selected);
    if(selected)link.setAttribute("aria-current",child?"location":"page");
    else link.removeAttribute("aria-current");
  }
  if(scroll)requestAnimationFrame(()=>document.getElementById(target).scrollIntoView());
}
for(const [link] of links) link.addEventListener("click",()=>toggleDirectory(false));
window.addEventListener("hashchange",()=>showPanel(true));
showPanel(Boolean(location.hash));
