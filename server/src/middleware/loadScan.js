const mongoose = require('mongoose');
const Scan = require('../models/Scan');
const AppError = require('../utils/AppError');

// Loads the scan in :id — but only if it belongs to the logged-in user.
// Someone else's scan gives 404 (not 403), so the API doesn't even reveal it exists.
async function loadScan(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return next(new AppError(404, 'Scan not found'));

  const scan = await Scan.findOne({ _id: id, user: req.user._id });
  if (!scan) return next(new AppError(404, 'Scan not found'));

  req.scan = scan;
  next();
}

module.exports = loadScan;
