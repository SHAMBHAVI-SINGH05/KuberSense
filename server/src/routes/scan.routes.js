const express = require('express');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const loadScan = require('../middleware/loadScan');
const { aiLimiter } = require('../middleware/rateLimit');
const { createScanSchema, listScansQuerySchema } = require('../validators/scan.schema');
const { createScan, listScans, getScan, deleteScan } = require('../controllers/scan.controller');
const { summarize, explain } = require('../controllers/ai.controller');

const router = express.Router();

router.use(requireAuth); // every scan route needs a logged-in user

router.post('/', validate(createScanSchema), createScan);
router.get('/', validate(listScansQuerySchema, 'query'), listScans);
router.get('/:id', loadScan, getScan);
router.delete('/:id', loadScan, deleteScan);

// AI: explains the saved results; never changes findings or scores.
router.post('/:id/ai/summary', aiLimiter, loadScan, summarize);
router.post('/:id/findings/:findingId/explain', aiLimiter, loadScan, explain);

module.exports = router;
