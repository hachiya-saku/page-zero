export type GalleryPhoto = {
  id: string; title: string; alt: string; quote: string | null;
  width: number; height: number; medium: string; large: string;
  taken: string | null; local: string | null; place: string | null; tags: string[];
  coordinates: { latitude: number; longitude: number } | null;
  exif: { manufacturer: string | null; camera: string | null; lens: string | null;
    aperture: number | null; exposureSeconds: number | null; iso: number | null;
    focalLengthMm: number | null; exposureCompensationEv: number | null };
};
export const dimensions = { month: '时间', place: '地点', camera: '设备', lens: '镜头', tags: '标签' };
export type Dimension = keyof typeof dimensions;
export const keys = Object.keys(dimensions) as Dimension[];
export type Selection = Partial<Record<Dimension,string[]>>;
export const photoPath = (id: string) => '/photography/' + encodeURIComponent(id) + '/';
export function values(p: GalleryPhoto, key: Dimension): string[] {
  if (key === 'tags') return p.tags;
  const value = key === 'month' ? (p.local ?? p.taken)?.slice(0,7) : key === 'place' ? p.place : p.exif[key];
  return value ? [value] : [];
}
export function matches(p: GalleryPhoto, selected: Selection, except?: Dimension) {
  return keys.every(k => k === except || !selected[k]?.length || values(p,k).some(v => selected[k]!.includes(v)));
}
export function facets(photos: GalleryPhoto[], key: Dimension, selected: Selection) {
  const counts = new Map<string,number>((selected[key] ?? []).map(v => [v,0]));
  for (const p of photos) if (matches(p,selected,key)) {
    for (const v of values(p,key)) counts.set(v,(counts.get(v) ?? 0)+1);
  }
  return [...counts].sort(([a],[b]) => key === 'month' ? b.localeCompare(a) : a.localeCompare(b,'zh-CN'));
}
export function sortPhotos(photos: GalleryPhoto[]) {
  return [...photos].sort((a,b) => {
    const left=(a.local ?? a.taken ?? '').slice(0,19), right=(b.local ?? b.taken ?? '').slice(0,19);
    return right.localeCompare(left) || a.id.localeCompare(b.id,'en');
  });
}
