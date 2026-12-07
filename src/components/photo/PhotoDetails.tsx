import { MapPin, Link as LinkIcon } from 'lucide-react';
import { photoPath, type GalleryPhoto } from '../../lib/photo/gallery';
import './photo.css';

export function PhotoDetails({photo, share = true, onVisit}: {photo: GalleryPhoto; share?: boolean; onVisit?: (()=>void)|null}) {
  const e=photo.exif;
  const time=photo.taken ?? photo.local;
  const shutter=e.exposureSeconds;
  const rows = [
    ['相机', [e.manufacturer,e.camera].filter(Boolean).filter((s,i,a) => i || !a[1]?.toLowerCase().startsWith(s!.toLowerCase())).join(' ')],
    ['镜头',e.lens], ['焦距',e.focalLengthMm != null && e.focalLengthMm + ' mm'],
    ['光圈',e.aperture != null && 'ƒ/' + e.aperture],
    ['快门',shutter != null && (shutter < 1 && Number.isInteger(1/shutter) ? '1/'+(1/shutter) : shutter) + ' s'],
    ['感光度',e.iso != null && 'ISO ' + e.iso],
    ['曝光补偿',e.exposureCompensationEv != null && e.exposureCompensationEv + ' EV'],
    ['拍摄时间',time?.replace('T',' ')], ['地点',photo.place],
  ];
  return <section className="photo-details"><h2>{photo.title}</h2>{photo.quote && <p className="photo-quote">{photo.quote}</p>}
    <dl>{rows.filter(([,v]) => v).map(([k,v]) => <div key={String(k)}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <div className="photo-links">{onVisit ? <button onClick={onVisit}><MapPin size={15}/>查看到访记录</button> : onVisit===undefined && photo.coordinates && <a href={'/footprints/#photo-'+photo.id}><MapPin size={15}/>查看足迹</a>}
    {share && <a href={photoPath(photo.id)}><LinkIcon size={15}/>分享链接</a>}</div>
  </section>;
}
export const shape = (p: GalleryPhoto) => p.width === p.height ? 'square' : p.width > p.height ? 'wide' : 'tall';
