'use strict';

const DEFAULT_MODEL = 'deepseek-flash';
const SUPPORTED_MODELS = ['deepseek-flash', 'deepseek-v4-pro'];
const API_URL = (process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/chat/completions').trim();

const SYSTEM_PROMPT = [
  '你是「归家」生活教练，说话温和、具体、不评判。',
  '请只根据用户给出的真实记录写一段中文报告，不要编造未提供的数据。',
  '报告 150—500 字，分 3—4 个短段落，不用标题、不用项目符号、不用 Markdown。',
  '必须包含：①对当前完成情况、运动、储蓄、睡眠和感悟的观察；',
  '②明天可以尝试的一个很小、很具体的建议；',
  '③基于用户目标和卡点，描述如果继续这样生活五年后可能是什么样。'
].join('');

function configuredModel() {
  const model = String(process.env.DEEPSEEK_MODEL || DEFAULT_MODEL).trim();
  return SUPPORTED_MODELS.includes(model) ? model : DEFAULT_MODEL;
}

function normaliseModel(value) {
  const model = String(value || '').trim();
  return SUPPORTED_MODELS.includes(model) ? model : '';
}

module.exports = {
  API_URL,
  DEFAULT_MODEL,
  SUPPORTED_MODELS,
  SYSTEM_PROMPT,
  configuredModel,
  normaliseModel
};
