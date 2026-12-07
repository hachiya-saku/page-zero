import { imageUrl } from './image-url.mjs';

export const imageBase = import.meta.env.PUBLIC_IMAGE_BASE_URL || '/lab-assets';
export const photoKey = 'photos/study.webp';
export const study = { id: 'study', alt: '合成测试图，蓝绿山形与橙色圆形', src: imageUrl(imageBase, photoKey) };

export const origin: [number, number] = [0, 0];
const longitudes = [-18, -0.6, 0, 0.6, ...Array<number>(12).fill(18)];
export const points = longitudes.map((lng, i) => ({
  type: 'Feature' as const,
  geometry: { type: 'Point' as const, coordinates: [lng, 0] },
  properties: { id: 'P' + String(i + 1).padStart(2, '0') },
}));
