const settings = require('../settings.service');

/**
 * Storage drivers. To add another provider (S3, Backblaze ...) create
 * `<name>.driver.js` exposing { name, save(buffer, fileName), remove(key) }
 * and register it here - nothing else in the codebase needs to change.
 */
const drivers = {
  local: require('./local.driver'),
  cloudinary: require('./cloudinary.driver'),
};

/** Driver chosen in Admin > Settings > Storage (used for new uploads). */
async function activeDriver() {
  const { driver } = await settings.get('storage');
  return drivers[driver] || drivers.local;
}

/** Driver by name - each media record remembers where its file lives. */
const driverByName = (name) => drivers[name] || drivers.local;

module.exports = { activeDriver, driverByName, drivers };
