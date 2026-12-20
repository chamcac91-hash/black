(() => {
  'use strict';
  const states = new Map();
  const palette = ['#17366c','#dc3535','#2f9fb8','#3e9368','#bc833a','#8974b4','#6f7a85'];
  const yearColors = {'2023':'#99a5b6','2024':'#399ccc','2025':'#17366c','2026':'#d93636'};
  const numeric = value => value !== null && value !== '' && Number.isFinite(Number(value));
  const safe = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const compact = value => Math.abs(value) >= 100000 ? (value / 10000).toFixed(0)+'万' : Number(value).toLocaleString('zh-CN', {maximumFractionDigits:2});

  function payload(shell) {
    return JSON.parse(shell.querySelector('.power-chart-data').textContent);
  }

  function addYearFilters(state) {
    const box = state.shell.querySelector('.power-chart-years');
    box.replaceChildren();
    if (state.data.mode !== 'timeline' || state.data.yearFilter === false) return;
    const years = [...new Set(state.data.series.flatMap(s => s.points.map(p => /^(\d{4})-/.exec(p.date)?.[1])).filter(Boolean))].sort();
    if (years.length < 2) return;
    state.years = new Set(years);
    for (const year of years) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox'; input.checked = true; input.value = year;
      input.setAttribute('aria-label', '筛选'+year+'年');
      input.addEventListener('change', () => {
        if (input.checked) state.years.add(year); else state.years.delete(year);
        state.saved = null;
        if (state.chart) state.chart.setOption(option(state), {notMerge:true});
      });
      label.append(input, document.createTextNode(year)); box.append(label);
    }
  }

  function option(state) {
    const d = state.data;
    const seasonal = d.mode !== 'timeline';
    const cats = d.categories || [...new Set(d.series.flatMap(s => s.points.map(p => String(p.date))))].sort();
    const categories = cats.filter(date => !state.years || state.years.has(date.slice(0,4)) || !/^\d{4}-/.test(date));
    const narrow = state.shell.clientWidth < 520;
    const colors = d.colors || d.series.map((s,i) => seasonal ? (yearColors[s.label] || palette[i%palette.length]) : palette[i%palette.length]);
    const saved = state.saved;
    const legend = {type:'scroll',selectedMode:'multiple',top:5,left:8,right:60,icon:'roundRect',itemWidth:16,itemHeight:3,itemGap:12,
      selected:state.legendSelected || saved?.legend?.[0]?.selected || d.legendSelected || {},textStyle:{fontSize:narrow?11:12,color:'#253a52'},
      pageIconColor:'#17366c',pageIconSize:10,animation:false};
    const series = d.series.map((s,i) => {
      const points = new Map(s.points.map(p => [String(p.date),p.value]));
      return {name:s.label,type:'line',connectNulls:d.connectObservations===true,smooth:false,showSymbol:false,symbolSize:4,
        data:categories.map(date => numeric(points.get(date)) ? Number(points.get(date)) : null),
        lineStyle:{width:seasonal && s.label === d.series.at(-1)?.label ? 2.8 : 1.8},
        itemStyle:{color:colors[i]},emphasis:{focus:'none'},blur:{lineStyle:{opacity:1},itemStyle:{opacity:1}},animation:false};
    });
    return {animation:false,color:colors,textStyle:{fontFamily:'Microsoft YaHei, sans-serif'},legend,
      grid:{left:narrow?49:62,right:narrow?17:25,top:d.unit?52:44,bottom:69,containLabel:false},
      toolbox:{right:4,top:1,itemSize:13,itemGap:9,feature:{restore:{title:'重置范围和筛选'},saveAsImage:{title:'下载图表',pixelRatio:2}}},
      tooltip:{trigger:'axis',confine:true,appendToBody:false,backgroundColor:'rgba(255,255,255,.97)',borderColor:'#bac8d9',
        textStyle:{fontSize:12,color:'#17304f'},axisPointer:{type:'line',lineStyle:{color:'#71849c',type:'dashed'}},
        formatter(items) { return (items.length?safe(items[0].axisValueLabel):'')+items.filter(p=>numeric(p.data)).map(p=>
          '<br>'+p.marker+safe(p.seriesName)+'：'+Number(p.data).toLocaleString('zh-CN',{minimumFractionDigits:d.digits,maximumFractionDigits:d.digits})+safe(d.unit||'')).join(''); }},
      xAxis:{type:'category',data:categories,boundaryGap:false,axisLine:{lineStyle:{color:'#bac7d7'}},axisTick:{show:false},
        axisLabel:{fontSize:narrow?10:11,color:'#65768c',hideOverlap:true,
          formatter(value) {
            if (d.mode==='daily') return value.replace('-', '/');
            if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(5);
            if (narrow && /^\d{4}-\d{2}$/.test(value)) return value.slice(2);
            return value;
          }}},
      yAxis:{type:'value',scale:true,name:d.unit||'',nameTextStyle:{fontSize:11,color:'#65768c',align:'left'},
        splitNumber:4,axisLabel:{color:'#65768c',fontSize:narrow?10:11,formatter:compact},
        splitLine:{lineStyle:{color:'#e4ebf3',type:'dashed'}},axisLine:{show:false}},
      dataZoom:[{type:'inside',filterMode:'none',zoomOnMouseWheel:'ctrl',moveOnMouseWheel:false,preventDefaultMouseMove:false,
        start:saved?.dataZoom?.[0]?.start??0,end:saved?.dataZoom?.[0]?.end??100},
        {type:'slider',filterMode:'none',bottom:9,height:19,left:narrow?49:62,right:narrow?17:25,
          start:saved?.dataZoom?.[1]?.start??0,end:saved?.dataZoom?.[1]?.end??100,
          brushSelect:false,borderColor:'#ccd7e5',fillerColor:'rgba(63,120,177,.17)',
          handleSize:'110%',handleStyle:{color:'#fff',borderColor:'#50769f'},textStyle:{fontSize:10,color:'#526b87'},
          dataBackground:{lineStyle:{color:'#9dacc1'},areaStyle:{color:'#e8eef5'}},selectedDataBackground:{lineStyle:{color:'#4a80ac'},areaStyle:{color:'#dce8f3'}}}],series};
  }

  function near(shell) {
    const box = shell.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.top < innerHeight+400 && box.bottom > -400;
  }

  function mount(state) {
    if (state.chart || !near(state.shell) || !window.echarts) return;
    state.chart = echarts.init(state.shell.querySelector('.power-chart-canvas'), null, {renderer:'canvas',useDirtyRect:true,devicePixelRatio:Math.min(devicePixelRatio||1,2)});
    state.chart.setOption(option(state));
    state.chart.on('legendselectchanged', event => {state.legendSelected={...event.selected};});
    state.chart.on('restore', () => {
      state.saved = null;
      state.legendSelected = null;
      if (state.years) {
        state.shell.querySelectorAll('.power-chart-years input').forEach(c=>{c.checked=true;state.years.add(c.value);});
      }
      state.chart.setOption(option(state),{notMerge:true});
    });
    state.shell.dataset.chartReady = 'true';
  }

  function release(state) {
    if (!state.chart) return;
    const o = state.chart.getOption();
    state.saved = {legend:o.legend,dataZoom:o.dataZoom};
    state.legendSelected = {...o.legend?.[0]?.selected};
    state.chart.dispose();state.chart=null;state.shell.dataset.chartReady='false';
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled=true;
    requestAnimationFrame(()=>{
      scheduled=false;
      for (const state of states.values()) {
        if (near(state.shell)) {mount(state);if(state.chart)state.chart.resize();}
        else release(state);
      }
    });
  }

  function register(shell, data) {
    const state={shell,data:data||payload(shell),chart:null,saved:null,years:null,legendSelected:null};
    states.set(shell,state);addYearFilters(state);
    return state;
  }

  function hydrology() {
    const script=document.getElementById('hydro-data');
    if (!script) return;
    const data=JSON.parse(script.textContent),station=document.getElementById('hydro-station'),mode=document.getElementById('hydro-mode');
    const years=[...new Set(data.dates.map(d=>d.slice(0,4)))].sort();
    const controls=document.getElementById('hydro-years');controls.replaceChildren();
    const chosen=new Set(years);
    for (const year of years) {
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';input.checked=true;input.value=year;
      input.addEventListener('change',()=>{if(input.checked)chosen.add(year);else chosen.delete(year);update();});
      label.append(input,document.createTextNode(year));controls.append(label);
    }
    const plots=[...document.querySelectorAll('.hydro-plot')].map(plot=>{
      plot.querySelector('canvas')?.remove();plot.querySelector('output')?.remove();
      const shell=document.createElement('div');shell.className='power-chart-shell';shell.style.setProperty('--power-chart-height','300px');
      shell.innerHTML='<div class="power-chart-years"></div><div class="power-chart-canvas" role="img"></div>';
      plot.append(shell);return {plot,shell,metric:plot.querySelector('h4').textContent,state:null};
    });
    function update() {
      for (const p of plots) {
        if (p.state) {release(p.state);states.delete(p.shell);}
        const metric=data.series.find(s=>s.station===station.value && s.metric===p.metric);
        const seasonal=mode.value==='season';
        const dates=seasonal?Array.from({length:366},(_,i)=>new Date(Date.UTC(2000,0,i+1)).toISOString().slice(5,10)):data.dates.slice(-90);
        const groups=seasonal?years.filter(y=>chosen.has(y)):['近90天'];
        const series=groups.map(year=>({label:year,points:dates.map(date=>{
          const rawDate=seasonal?year+'-'+date:date,index=data.dates.indexOf(rawDate);
          return {date,value:metric && index>=0?metric.values[index]:null};
        })}));
        const d={title:p.metric,mode:seasonal?'daily':'timeline',unit:metric?.unit||'',digits:1,categories:dates,series,yearFilter:false};
        p.state=register(p.shell,d);
      }
      schedule();
    }
    station.addEventListener('change',update);mode.addEventListener('change',update);update();
  }

  function boot() {
    if (!window.echarts) {
      document.querySelectorAll('.power-chart-canvas').forEach(el=>el.textContent='图表资源未加载，请检查 assets/echarts.min.js');
      return;
    }
    document.querySelectorAll('.power-chart-shell').forEach(shell=>register(shell));
    hydrology();
    const observer=new IntersectionObserver(schedule,{rootMargin:'400px'});
    states.forEach(state=>observer.observe(state.shell));
    new MutationObserver(schedule).observe(document.querySelector('main')||document.body,{subtree:true,attributes:true,attributeFilter:['class']});
    window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
    document.addEventListener('click',event=>{if(event.target.closest('.panel-tabs,.side-toc,.subpanel-tabs'))schedule();});
    window.powerCharts={states,refresh:schedule};schedule();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);else boot();
})();
