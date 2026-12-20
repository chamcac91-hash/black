(()=>{
 const box=document.createElement('div');box.id='portrait-image-viewer';box.setAttribute('role','dialog');box.setAttribute('aria-label','图片预览');
 box.innerHTML='<div class="portrait-viewer-bar"><span>图片预览</span><button type="button" class="portrait-size">放大</button><button type="button" class="portrait-close">关闭</button></div><div class="portrait-viewer-scroll"><img alt=""></div>';
 document.body.append(box);const image=box.querySelector('img'),scroller=box.querySelector('.portrait-viewer-scroll'),size=box.querySelector('.portrait-size');let enlarged=false,oldOverflow='';
 function fit(){enlarged=false;image.style.width='100%';size.textContent='放大';scroller.scrollTo(0,0)}
 function zoom(){if(enlarged){fit();return}enlarged=true;image.style.width=Math.max(image.naturalWidth,innerWidth*2)+'px';size.textContent='适宽'}
 function close(){box.classList.remove('open');document.body.style.overflow=oldOverflow;image.removeAttribute('src')}
 size.addEventListener('click',zoom);image.addEventListener('click',zoom);box.querySelector('.portrait-close').addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 document.addEventListener('click',event=>{
  if(innerWidth>760)return;const target=event.target.closest('main img');if(!target||!target.getAttribute('src'))return;
  event.preventDefault();event.stopImmediatePropagation();image.src=target.currentSrc||target.src;image.alt=target.alt||'';oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';box.classList.add('open');fit();
 },true);
})();
