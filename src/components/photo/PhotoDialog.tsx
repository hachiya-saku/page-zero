import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from 'lucide-react';
import { type GalleryPhoto } from '../../lib/photo/gallery';
import { PhotoDetails, shape } from './PhotoDetails';

export default function PhotoDialog({photos,initial,onClose,visitAction}: {photos:GalleryPhoto[]; initial:number; onClose:()=>void; visitAction?:(photo:GalleryPhoto)=>(()=>void)|null}) {
  const [index,setIndex]=useState(initial);
  const [immersive,setImmersive]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const close=useRef<HTMLButtonElement>(null);
  const photo=photos[index];
  useEffect(() => {
    const el=dialog.current!, trigger=document.activeElement as HTMLElement | null;
    const overflow=document.body.style.overflow;
    const x=window.scrollX,y=window.scrollY;
    el.showModal(); close.current?.focus({preventScroll:true});
    document.body.style.overflow='hidden';
    const changed=() => setImmersive(document.fullscreenElement === el);
    document.addEventListener('fullscreenchange',changed);
    return () => {
      document.removeEventListener('fullscreenchange',changed);
      el.close(); document.body.style.overflow=overflow;
      trigger?.focus({preventScroll:true}); window.scrollTo(x,y);
    };
  },[]);
  async function toggleFull() {
    if (immersive) {
      if (document.fullscreenElement) await document.exitFullscreen();
      setImmersive(false);
    } else {
      try { await dialog.current!.requestFullscreen(); } catch { /* In-page full view on unsupported browsers. */ }
      setImmersive(true);
    }
  }
  return <dialog className={'photo-dialog '+shape(photo)+(immersive?' immersive':'')} ref={dialog} aria-label={photo.title}
    onCancel={e => {e.preventDefault(); if(immersive) void toggleFull(); else onClose();}}
    onClick={e => { if(e.target===dialog.current) {
      const r=dialog.current!.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) onClose();
    }}}
    onKeyDown={e => {
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        e.preventDefault(); setIndex(n => Math.max(0,Math.min(photos.length-1,n+(e.key==='ArrowRight'?1:-1))));
      }
    }}>
    <div className="photo-tools">
      <span aria-live="polite">{index+1} / {photos.length}</span>
      <button aria-label="上一张" title="上一张" disabled={!index} onClick={() => setIndex(index-1)}><ChevronLeft/></button>
      <button aria-label="下一张" title="下一张" disabled={index===photos.length-1} onClick={() => setIndex(index+1)}><ChevronRight/></button>
      <button aria-label={immersive?'退出全屏':'全屏欣赏'} title={immersive?'退出全屏':'全屏欣赏'} onClick={() => void toggleFull()}>{immersive?<Minimize/>:<Maximize/>}</button>
      <button aria-label="关闭" title="关闭" ref={close} onClick={onClose}><X/></button>
    </div>
    <div className="photo-spread"><div className="photo-plate"><img src={immersive?photo.large:photo.medium} alt={photo.alt} width={photo.width} height={photo.height}/></div>
    {!immersive && <PhotoDetails photo={photo} onVisit={visitAction?.(photo)}/>}</div>
  </dialog>;
}
