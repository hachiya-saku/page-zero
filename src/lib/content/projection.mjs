import { imageUrl } from '../image-url.mjs';
const fields = (record, keys) => Object.fromEntries(keys.map(key => [key, record[key]]));
const published = rows => rows.filter(row => row.status === 'published');
const coordinates = (scope, loc) => scope === 'exact' ? loc.coordinates : scope === 'approximate' ? loc.publicCoordinates : null;

export function project(catalog) {
  const photos = published(catalog.photos).map(p => {
    const scope = p.location.locationVisibility;
    return { ...fields(p, ['id','title','quote','alt','tags','takenAt','takenAtLocal','createdAt','showOnHomepage']),
      image: fields(p.image, ['width','height','focus','variants']),
      exif: fields(p.exif, ['manufacturer','camera','lens','aperture','exposureSeconds','iso','focalLengthMm','exposureCompensationEv']),
      coordinates: coordinates(scope, p.location),
      locationName: scope === 'exact' ? p.location.name : null,
      placeId: scope === 'exact' ? p.placeId : null, visitId: scope === 'exact' ? p.visitId : null };
  });
  const places = published(catalog.places).map(p => ({
    ...fields(p, ['id','name','countryCode','city']), coordinates: coordinates(p.locationVisibility, p),
  }));
  const visits = published(catalog.visits).map(v => fields(v, ['id','placeId','visitedOn','endedOn','note','createdAt']));
  const restricted = new Set(catalog.photos.filter(p => p.location.locationVisibility !== 'exact').map(p => p.id));
  const projects = published(catalog.projects).map(p => fields(p, ['id','slug','title','summary','description','stage','techStack','coverPhotoId','repositoryUrl','demoUrl','startedOn']));
  const sensitiveProjects = new Set(projects.filter(p => restricted.has(p.coverPhotoId)).map(p => p.id));
  const articles = published(catalog.articles).map(a => {
    const suppress = [a.coverPhotoId, ...a.photoIds].some(id => restricted.has(id)) || a.relatedProjectIds.some(id => sensitiveProjects.has(id));
    return { ...fields(a, ['id','slug','title','summary','publishedAt','category','tags','pinned','coverPhotoId','photoIds','relatedProjectIds']),
      ...(a.body===undefined?{}:{body:a.body}),
      relatedPlaceIds: suppress ? [] : a.relatedPlaceIds, relatedVisitIds: suppress ? [] : a.relatedVisitIds };
  });
  return { schemaVersion: 1, photos, places, visits, articles, projects,
    friends: published(catalog.friends).filter(f => f.enabled).map(f => fields(f, ['id','name','description','url','avatar','group','order'])) };
}

export function findPhotos(view, term = '', date = '') {
  const placeNames = new Map(view.places.map(p => [p.id, p.name]));
  return view.photos.filter(p => {
    const localDate = p.takenAtLocal ?? p.takenAt ?? '';
    return localDate.startsWith(date) && [p.title, ...p.tags, p.locationName, placeNames.get(p.placeId)]
      .filter(Boolean).some(value => value.toLowerCase().includes(term.toLowerCase()));
  });
}
export function photoAsset(view, id, base, size = 'medium') {
  const photo = view.photos.find(item => item.id === id);
  if (!photo) throw Error('Unknown public photo: ' + id);
  const variant = photo.image.variants[size];
  return { width: variant.width, height: variant.height, src: imageUrl(base, variant.path), alt: photo.alt };
}
export function geoPhotos(view) {
  return { type: 'FeatureCollection', features: view.photos.filter(p => p.coordinates).map(p => ({
    type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: [p.coordinates.longitude, p.coordinates.latitude] },
  })) };
}
