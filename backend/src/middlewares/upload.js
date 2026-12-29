const multer = require('multer');

/** Files are kept in memory, optimised by media.service, then handed to the storage driver. */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
});

module.exports = upload;
