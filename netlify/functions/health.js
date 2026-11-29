'use strict';

const { SUPPORTED_MODELS, configuredModel } = require('../../lib/ai');

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
};

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
    return {
      statusCode: 405,
      headers: HEADERS,
      body: JSON.stringify({ ok: false, error: '只支持 GET' })
    };
  }

  return {
    statusCode: 200,
    headers: HEADERS,
    body: JSON.stringify({
      ok: true,
      configured: Boolean(String(process.env.DEEPSEEK_API_KEY || '').trim()),
      model: configuredModel(),
      models: SUPPORTED_MODELS,
      mock: false
    })
  };
};
