'use strict';

const { SUPPORTED_MODELS, configuredModel } = require('../lib/ai');

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ ok: false, error: '只支持 GET' });
    return;
  }
  res.status(200).json({
    ok: true,
    configured: Boolean(String(process.env.DEEPSEEK_API_KEY || '').trim()),
    model: configuredModel(),
    models: SUPPORTED_MODELS,
    mock: false
  });
};
