const fs = require('fs/promises');
const path = require('path');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', '..', 'public', 'uploads');

/** Default driver: files live in backend/public/uploads and are served at /uploads/... */
module.exports = {
  name: 'local',

  async save(buffer, fileName) {
    const now = new Date();
    const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    await fs.mkdir(path.join(UPLOAD_ROOT, folder), { recursive: true });
    const key = `${folder}/${fileName}`;
    await fs.writeFile(path.join(UPLOAD_ROOT, key), buffer);
    return { url: `/uploads/${key}`, key };
  },

  async remove(key) {
    const target = path.resolve(UPLOAD_ROOT, key);
    if (!target.startsWith(UPLOAD_ROOT)) return; // never delete outside the uploads folder
    await fs.unlink(target).catch(() => {});
  },
};
