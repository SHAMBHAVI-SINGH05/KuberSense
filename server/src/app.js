const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const scanRoutes = require('./routes/scan.routes');
const insightsRoutes = require('./routes/insights.routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Render sends requests through one trusted ingress hop and appends the actual
// client address to X-Forwarded-For. Trust only that hop so rate limiting can
// use req.ip without trusting arbitrary client-supplied forwarded addresses.
// Do not use `true` here: it would trust every hop in the header chain.
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet());                                              // security headers
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true })); // only our React app; allow cookies
app.use(express.json({ limit: '1100kb' }));                      // 1 MiB YAML plus JSON envelope
app.use(cookieParser());                                        // fills req.cookies (auth token)

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/scans', scanRoutes);
app.use('/api', insightsRoutes);                                // dashboard, workloads, rules, settings

app.use(notFound);      // must come after all routes
app.use(errorHandler);  // must be last

module.exports = app;
