import {useState} from 'react';
import {photoPath,type GalleryPhoto} from '../../lib/photo/gallery';
import PhotoDialog from './PhotoDialog';
type Props={photos:GalleryPhoto[];showTitle:boolean;showQuote:boolean;showExif:boolean};
export default function ArticlePhotos({photos,showTitle,showQuote,showExif}:Props){
  const [index,setIndex]=useState<number|null>(null);
  return <><div className="article-photos">{photos.map((p,i)=><figure key={p.id}><a href={photoPath(p.id)} onClick={e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();e.currentTarget.focus();setIndex(i);
  }}><img loading="lazy" src={p.medium} alt={p.alt} width={p.width} height={p.height}/></a>
  <figcaption>{showTitle && <strong>{p.title}</strong>}{showQuote && p.quote && <p>{p.quote}</p>}
  {showExif && <small>{[p.exif.camera,p.exif.lens,p.exif.aperture && 'ƒ/'+p.exif.aperture,p.exif.exposureSeconds && p.exif.exposureSeconds+' s',p.exif.iso && 'ISO '+p.exif.iso,p.exif.focalLengthMm && p.exif.focalLengthMm+' mm',p.exif.exposureCompensationEv!=null && p.exif.exposureCompensationEv+' EV'].filter(Boolean).join(' · ')}</small>}</figcaption></figure>)}</div>
  {index!==null && <PhotoDialog photos={photos} initial={index} onClose={()=>setIndex(null)}/>}</>;
}
