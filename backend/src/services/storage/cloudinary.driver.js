const { v2: cloudinary } = require('cloudinary');
const settings = require('../settings.service');

async function configure() {
  const { cloudinary: c } = await settings.get('storage');
  if (!c.cloudName || !c.apiKey || !c.apiSecret) {
    throw new Error('Cloudinary is selected but its keys are missing. Add them in Admin > Settings > Storage.');
  }
  cloudinary.config({ cloud_name: c.cloudName, api_key: c.apiKey, api_secret: c.apiSecret, secure: true });
  return c;
}

module.exports = {
  name: 'cloudinary',

  async save(buffer, fileName) {
    const c = await configure();
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: c.folder || 'cakeshop', public_id: fileName.replace(/\.[^.]+$/, ''), resource_type: 'image' },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(buffer);
    });
    return { url: result.secure_url, key: result.public_id };
  },

  async remove(key) {
    await configure();
    await cloudinary.uploader.destroy(key).catch(() => {});
  },
};
