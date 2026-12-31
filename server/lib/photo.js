const sharp = require('sharp');
const { error } = require('./security');
const MAX_BYTES = 512 * 1024;
async function decodePhoto(value, alt) {
  if (value == null) return { data: null, alt: null };
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_BYTES / 3) * 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw error(400, 'Choose a photo under 512 KB after compression.');
  }
  const input = Buffer.from(value, 'base64');
  if (input.length > MAX_BYTES || input[0] !== 255 || input[1] !== 216) throw error(400, 'Invalid JPEG photo.');
  if (alt !== undefined && (typeof alt !== 'string' || alt.length > 250)) throw error(400, 'Photo description must be up to 250 characters.');
  try {
    const pipeline = sharp(input, { limitInputPixels: 4_000_000, failOn: 'warning' });
    const metadata = await pipeline.metadata();
    if (metadata.format !== 'jpeg') throw new Error('Not JPEG');
    const data = await pipeline.rotate().resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).jpeg({quality:78}).toBuffer();
    if (data.length > MAX_BYTES) throw new Error('Too large');
    return { data, alt: (alt || '').trim() || null };
  } catch {
    throw error(400, 'This photo could not be processed. Choose another photo.');
  }
}
module.exports = { decodePhoto, MAX_BYTES };
