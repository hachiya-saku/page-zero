/** A local mount (e.g. /lab-assets) or an HTTP(S) bucket prefix. */
export function imageUrl(base, key) {
  if (typeof key !== 'string' || !key.split('/').every(part =>
    /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(part))) {
    throw new Error('Invalid image object key');
  }
  const local = /^\/(?!\/)/.test(base);
  if ((!local && !/^https?:\/\//i.test(base)) || /[\\?#\s]/.test(base)) {
    throw new Error('Invalid image base');
  }
  const url = new URL(base, 'http://local.invalid');
  if (url.username || url.password) throw new Error('Unexpected credentials');
  url.pathname = url.pathname.replace(/\/?$/, '/') + key;
  return local ? url.pathname : url.href;
}
