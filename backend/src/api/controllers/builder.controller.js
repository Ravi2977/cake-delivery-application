const { CakeOption } = require('../../models');
const settings = require('../../services/settings.service');
const pricing = require('../../services/pricing.service');
const media = require('../../services/media.service');
const { ok } = require('../../utils/http');

/** Everything the cake builder needs: options grouped by step + fees and rules. */
exports.options = async (_req, res) => {
  const [options, builder] = await Promise.all([
    CakeOption.find({ isActive: true }).sort({ sortOrder: 1, price: 1 }).select('-createdAt -updatedAt -__v -isActive').lean(),
    settings.get('builder'),
  ]);
  const grouped = Object.fromEntries(CakeOption.TYPES.map((t) => [t, []]));
  for (const option of options) grouped[option.type].push(option);
  ok(res, { config: builder, options: grouped });
};

exports.price = async (req, res) => {
  ok(res, await pricing.priceCustomCake(req.body.selections, { hasReference: Boolean(req.body.hasReference) }));
};

/** Customer reference photo for a custom cake (re-encoded by sharp, so only real images get stored). */
exports.uploadReference = async (req, res) => {
  const saved = await media.upload(req.file, { maxWidth: 1200 });
  ok(res, { url: saved.url }, undefined, 201);
};
