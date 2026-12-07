export const chapters = [
  { number: '00', en: 'PROLOGUE', title: '首页', path: '/' },
  { number: '01', en: 'JOURNAL', title: '博客', path: '/blog/' },
  { number: '02', en: 'PHOTOGRAPHY', title: '摄影', path: '/photography/' },
  { number: '03', en: 'FOOTPRINTS', title: '足迹', path: '/footprints/' },
  { number: '04', en: 'PROJECTS', title: '作品', path: '/projects/' },
  { number: '05', en: 'CONNECTIONS', title: '友链', path: '/friends/' },
  { number: '06', en: 'EPILOGUE', title: '关于', path: '/about/' },
] as const;
export type Chapter = typeof chapters[number];
