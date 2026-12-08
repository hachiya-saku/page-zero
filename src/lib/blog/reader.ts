const prose=document.querySelector<HTMLElement>('.prose');
if(prose){
  const progress=document.querySelector<HTMLProgressElement>('#reading-progress')!;
  const article=document.querySelector<HTMLElement>('.reading')!;
  const nav=[...document.querySelectorAll<HTMLAnchorElement>('.reading-toc nav a')];
  const headings=nav.map(a=>document.getElementById(a.hash.slice(1))!);
  function track(){
    const box=article.getBoundingClientRect();
    progress.value=Math.min(1,Math.max(0,(innerHeight-box.top)/Math.max(1,box.height)));
    let current=0;headings.forEach((h,i)=>{if(h.getBoundingClientRect().top<innerHeight*.35)current=i;});
    nav.forEach((a,i)=>{if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  }
  const details=document.querySelector<HTMLDetailsElement>('.reading-toc details');
  if(details)details.open=!matchMedia('(max-width:48rem)').matches;
  track();window.addEventListener('scroll',track,{passive:true});new ResizeObserver(track).observe(article);
  const ref=document.referrer;
  if(ref && new URL(ref).origin===location.origin && new URL(ref).pathname==='/blog/')document.querySelector<HTMLAnchorElement>('.return-blog')!.href=ref;
  for(const pre of prose.querySelectorAll('pre')){
    const button=document.createElement('button');button.className='copy-code';button.textContent='复制代码';
    button.onclick=async()=>{
      const text=pre.querySelector('code')?.textContent??'';
      try{
        if(navigator.clipboard)await navigator.clipboard.writeText(text);
        else {const el=document.createElement('textarea');el.value=text;button.after(el);el.select();const copied=document.execCommand('copy');el.remove();button.focus();if(!copied)throw Error();}
        button.textContent='已复制';
      }catch{button.textContent='请选择代码复制';}
    };
    pre.before(button);
  }
  const dialog=document.querySelector<HTMLDialogElement>('.external-preview')!,large=dialog.querySelector('img')!;
  for(const img of prose.querySelectorAll<HTMLImageElement>('img:not(.article-photos img)')){
    if(img.closest('a,button,astro-island'))continue;
    const button=document.createElement('button');button.className='external-image';button.ariaLabel='预览 '+img.alt;
    img.replaceWith(button);button.append(img);button.onclick=()=>{large.src=img.src;large.alt=img.alt;dialog.showModal();};
  }
  dialog.querySelector('button')!.onclick=()=>dialog.close();
}
