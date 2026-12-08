import { MapPin, Link as LinkIcon } from 'lucide-react';
import { photoPath, type GalleryPhoto } from '../../lib/photo/gallery';
import './photo.css';

function Metadata({rows, grid=false}: {rows: [string, string | null | undefined][]; grid?: boolean}) {
  const items=rows.filter(([,value])=>value);
  if (!items.length) return null;
  return <dl className={grid?'exposure-grid':'caption-list'}>
    {items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function PhotoDetails({photo, share = true, onVisit}: {photo: GalleryPhoto; share?: boolean; onVisit?: (()=>void)|null}) {
  const e=photo.exif;
  const time=photo.taken ?? photo.local;
  const shutter=e.exposureSeconds;
  const camera=[e.manufacturer,e.camera].filter(Boolean).filter((s,i,a) => i || !a[1]?.toLowerCase().startsWith(s!.toLowerCase())).join(' ');
  const visitLink=onVisit===undefined && photo.coordinates;
  return <section className="photo-details">
    <p className="photo-chapter" lang="en">02 / Photography</p>
    <h2>{photo.title}</h2>{photo.quote && <p className="photo-quote">{photo.quote}</p>}
    <Metadata rows={[['相机',camera],['镜头',e.lens]]}/>
    <Metadata grid rows={[
      ['光圈',e.aperture == null ? null : 'ƒ/'+e.aperture],
      ['快门',shutter == null ? null : (shutter < 1 && Number.isInteger(1/shutter) ? '1/'+(1/shutter) : shutter)+' s'],
      ['感光度',e.iso == null ? null : 'ISO '+e.iso],
      ['焦距',e.focalLengthMm == null ? null : e.focalLengthMm+' mm'],
      ['曝光补偿',e.exposureCompensationEv == null ? null : e.exposureCompensationEv+' EV'],
    ]}/>
    <Metadata rows={[['拍摄时间',time?.replace('T',' ')],['地点',photo.place]]}/>
    {(share || onVisit || visitLink) && <div className="photo-links">
      {onVisit ? <button onClick={onVisit}><MapPin size={15}/>查看到访记录</button> : visitLink && <a href={'/footprints/#photo-'+photo.id}><MapPin size={15}/>查看足迹</a>}
      {share && <a href={photoPath(photo.id)}><LinkIcon size={15}/>分享链接</a>}
    </div>}
  </section>;
}
export const shape = (p: GalleryPhoto) => p.width === p.height ? 'square' : p.width > p.height ? 'wide' : 'tall';
