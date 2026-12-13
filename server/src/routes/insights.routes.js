const express = require('express');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { policySchema, pricingSchema } = require('../validators/settings.schema');
const c = require('../controllers/insights.controller');

// Pages that are about the user's whole account rather than one scan.
const router = express.Router();

router.get('/dashboard', requireAuth, c.dashboard);
router.get('/workloads', requireAuth, c.workloads);
router.get('/rules', requireAuth, c.listRules);
router.get('/settings', requireAuth, c.getUserSettings);
router.put('/settings/policy', requireAuth, validate(policySchema), c.updatePolicy);
router.put('/settings/pricing', requireAuth, validate(pricingSchema), c.updatePricing);

module.exports = router;
