import { useState } from 'react';
import { type GalleryPhoto, photoPath } from '../../lib/photo/gallery';
import PhotoDialog from './PhotoDialog';

export default function InlinePhoto({photo}: {photo: GalleryPhoto}) {
  const [open,setOpen]=useState(false);
  return <><a className="inline-photo" href={photoPath(photo.id)} aria-label={'查看 '+photo.title} onClick={e => {
    if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); e.currentTarget.focus({preventScroll:true}); setOpen(true);
  }}><img loading="lazy" src={photo.medium} alt={photo.alt} width={photo.width} height={photo.height}/></a>
    {open && <PhotoDialog photos={[photo]} initial={0} onClose={() => setOpen(false)}/>}</>;
}
