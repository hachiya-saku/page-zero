import sharp from 'sharp';
export const GET = async () => {
  const source = '<svg width="160" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#e4eff1"/><circle cx="112" cy="30" r="12" fill="#db8052"/><path d="m0 95 42-59 40 40 32-27 46 51H0" fill="#34645e"/></svg>';
  const bytes = await sharp(Buffer.from(source)).webp().toBuffer();
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp' } });
};
