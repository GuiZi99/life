'use strict';

const {
  API_URL,
  SUPPORTED_MODELS,
  SYSTEM_PROMPT,
  configuredModel,
  normaliseModel
} = require('../../lib/ai');

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
};

function send(statusCode, payload) {
  return { statusCode, headers: HEADERS, body: JSON.stringify(payload) };
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return send(405, { ok: false, error: '只支持 POST' });
  }

  let body = null;
  try {
    body = JSON.parse(event.body || '');
  } catch (err) {
    return send(400, { ok: false, error: '请求格式不正确' });
  }
  if (!body || typeof body !== 'object') {
    return send(400, { ok: false, error: '请求格式不正确' });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 50 || prompt.length > 16000) {
    return send(400, { ok: false, error: '报告上下文不完整' });
  }

  const key = String(body.apiKey || '').trim() || String(process.env.DEEPSEEK_API_KEY || '').trim();
  if (!key) {
    return send(400, { ok: false, error: '还没有配置 DeepSeek API Key' });
  }
  if (key.length > 300) {
    return send(400, { ok: false, error: 'API Key 长度不正确' });
  }

  const requestedModel = String(body.model || '').trim();
  const model = requestedModel ? normaliseModel(requestedModel) : configuredModel();
  if (!model) {
    return send(400, {
      ok: false,
      error: `当前接口支持 ${SUPPORTED_MODELS.join(' / ')}；请在设置里改成其中一个模型名`
    });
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
        return send(502, { ok: false, error: `DeepSeek 拒绝了这把 Key（${status}）。请重新创建并保存 Key。` });
      }
      const detail = raw ? raw.slice(0, 300) : '';
      return send(502, {
        ok: false,
        error: `AI 服务返回 ${status}` + (detail ? `：${detail}` : '')
      });
    }

    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
    if (typeof text !== 'string' || !text.trim()) {
      return send(502, { ok: false, error: 'AI 没有返回有效文字' });
    }

    return send(200, { ok: true, text: text.trim(), model });
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || err.code === 'ABORT_ERR');
    return send(502, {
      ok: false,
      error: aborted
        ? 'AI 生成超时，请稍后再试'
        : `连接 AI 服务失败：${err && err.message ? err.message : '网络错误'}`
    });
  } finally {
    clearTimeout(timeout);
  }
};
