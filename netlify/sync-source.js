'use strict';

const crypto = require('node:crypto');
const { getStore } = require('@netlify/blobs');

const STORE_NAME = 'guijia-sync';
const MAX_PAYLOAD = 320 * 1024;
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
};

function reply(statusCode, body) {
  return { statusCode, headers: HEADERS, body: JSON.stringify(body) };
}

function headerValue(event, name) {
  const headers = event.headers || {};
  const wanted = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === wanted) return headers[key];
  }
  return undefined;
}

function countHeader(event, name) {
  const raw = headerValue(event, name);
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function codeFrom(event) {
  const headers = event.headers || {};
  const raw = headers.authorization || headers.Authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(String(raw));
  return match ? match[1].trim().toUpperCase() : '';
}

function validCode(code) {
  return /^[A-Z0-9]{20,80}$/.test(code);
}

function slotKey(code) {
  return 'slots/' + crypto.createHash('sha256').update('guijia-sync-v1:' + code).digest('hex');
}

exports.handler = async function handler(event) {
  const method = event.httpMethod;
  if (!['GET', 'PUT', 'DELETE'].includes(method)) {
    return reply(405, { ok: false, error: '只支持 GET / PUT / DELETE' });
  }

  const code = codeFrom(event);
  if (!validCode(code)) {
    return reply(401, { ok: false, error: '同步码无效。请检查后重试。' });
  }

  let store;
  try {
    const siteID = process.env.BLOBS_SITE_ID || process.env.NETLIFY_SITE_ID || '';
    const token = process.env.BLOBS_TOKEN || '';
    store = siteID && token
      ? getStore({ name: STORE_NAME, siteID, token })
      : getStore(STORE_NAME);
  } catch (err) {
    console.error('sync getStore failed', err);
    return reply(503, { ok: false, error: '云端同步暂时不可用。' });
  }

  const key = slotKey(code);

  try {
    if (method === 'GET') {
      const record = await store.get(key, { type: 'json' });
      if (!record || !record.payload) {
        return reply(404, { ok: false, error: '这个同步码还没有云端记录。' });
      }
      return reply(200, {
        ok: true,
        payload: record.payload,
        updatedAt: Number(record.updatedAt) || 0,
        deviceId: String(record.deviceId || ''),
        savedAt: Number(record.savedAt) || 0,
        sleepCount: Number(record.sleepCount) || 0,
        insightsCount: Number(record.insightsCount) || 0
      });
    }

    if (method === 'DELETE') {
      await store.delete(key);
      return reply(200, { ok: true });
    }

    let body = event.body || '{}';
    if (event.isBase64Encoded) body = Buffer.from(body, 'base64').toString('utf8');
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch (err) {
      return reply(400, { ok: false, error: '请求格式不对。' });
    }

    const payload = String(parsed.payload || '');
    const updatedAt = Math.floor(Number(parsed.updatedAt) || 0);
    const deviceId = String(parsed.deviceId || '').slice(0, 80);
    if (!payload || payload.length > MAX_PAYLOAD) {
      return reply(400, { ok: false, error: '同步数据为空或过大。' });
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(payload)) {
      return reply(400, { ok: false, error: '同步数据格式不对。' });
    }
    if (updatedAt <= 0) {
      return reply(400, { ok: false, error: '缺少更新时间。' });
    }

    const sleepCount = countHeader(event, 'x-sync-sleep');
    const insightsCount = countHeader(event, 'x-sync-insights');
    const hasCounts = sleepCount !== null && insightsCount !== null;
    const existing = await store.get(key, { type: 'json' });
    const existingRich = !!existing
      && (Number(existing.sleepCount || 0) + Number(existing.insightsCount || 0) > 0);

    // 防止旧版/空白手机把已有的睡眠和感悟覆盖掉。
    if (existingRich) {
      if (!hasCounts) {
        return reply(409, {
          ok: false,
          error: '这次上传没有带记录计数，已拒绝覆盖云端。请刷新手机页面后重试。'
        });
      }
      if (sleepCount + insightsCount === 0) {
        return reply(409, {
          ok: false,
          error: '这次上传没有睡眠或感悟记录，已拒绝覆盖云端。请先刷新页面再下载云端。'
        });
      }
    }

    await store.setJSON(key, {
      payload,
      updatedAt,
      deviceId,
      savedAt: Date.now(),
      sleepCount: hasCounts ? sleepCount : 0,
      insightsCount: hasCounts ? insightsCount : 0
    });

    return reply(200, { ok: true, updatedAt });
  } catch (err) {
    return reply(502, { ok: false, error: '云端同步失败，请稍后再试。' });
  }
};
