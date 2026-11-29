'use strict';

const {
  API_URL,
  SUPPORTED_MODELS,
  SYSTEM_PROMPT,
  configuredModel,
  normaliseModel
} = require('../lib/ai');

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.status(status).json(payload);
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (err) { return null; }
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  if (req.method !== 'POST') {
    send(res, 405, { ok: false, error: '只支持 POST' });
    return;
  }

  const body = await readBody(req);
  if (!body || typeof body !== 'object') {
    send(res, 400, { ok: false, error: '请求格式不正确' });
    return;
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 50 || prompt.length > 16000) {
    send(res, 400, { ok: false, error: '报告上下文不完整' });
    return;
  }

  const key = String(body.apiKey || '').trim() || String(process.env.DEEPSEEK_API_KEY || '').trim();
  if (!key) {
    send(res, 400, { ok: false, error: '还没有配置 DeepSeek API Key' });
    return;
  }
  if (key.length > 300) {
    send(res, 400, { ok: false, error: 'API Key 长度不正确' });
    return;
  }

  const requestedModel = String(body.model || '').trim();
  const model = requestedModel ? normaliseModel(requestedModel) : configuredModel();
  if (!model) {
    send(res, 400, {
      ok: false,
      error: `当前接口支持 ${SUPPORTED_MODELS.join(' / ')}；请在设置里改成其中一个模型名`
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);
  try {
    const upstream = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt }
        ],
        temperature: 0.65,
        max_tokens: 900,
        stream: false
      }),
      signal: controller.signal
    });

    const raw = await upstream.text();
    let data = null;
    try { data = JSON.parse(raw); } catch (err) { data = null; }

    if (!upstream.ok) {
      const status = upstream.status;
      if (status === 401 || status === 403) {
        send(res, 502, { ok: false, error: `DeepSeek 拒绝了这把 Key（${status}）。请重新创建并保存 Key。` });
        return;
      }
      const detail = raw ? raw.slice(0, 300) : '';
      send(res, 502, {
        ok: false,
        error: `AI 服务返回 ${status}` + (detail ? `：${detail}` : '')
      });
      return;
    }

    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
    if (typeof text !== 'string' || !text.trim()) {
      send(res, 502, { ok: false, error: 'AI 没有返回有效文字' });
      return;
    }

    send(res, 200, { ok: true, text: text.trim(), model });
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || err.code === 'ABORT_ERR');
    send(res, 502, {
      ok: false,
      error: aborted
        ? 'AI 生成超时，请稍后再试'
        : `连接 AI 服务失败：${err && err.message ? err.message : '网络错误'}`
    });
  } finally {
    clearTimeout(timeout);
  }
};
