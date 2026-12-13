const { z } = require('zod');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { SYSTEM_PROMPT, summaryPrompt, explainPrompt, askPrompt } = require('./prompts');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// What we accept back from the AI. Anything else counts as a bad response.
const summarySchema = z.object({
  summary: z.string().min(1).max(2000),
  topRisks: z.array(z.string().max(400)).max(5),
  nextSteps: z.array(z.string().max(400)).max(5),
});

const explanationSchema = z.object({
  explanation: z.string().min(1).max(2000),
  whyItMatters: z.string().max(1500),
  howToFix: z.string().max(2500),
  exampleYaml: z.string().max(3000),
  caveats: z.string().max(1500),
});

const answerSchema = z.object({
  answer: z.string().min(1).max(3000),
  relatedRuleIds: z.array(z.string().max(20)).max(20),
});

// One HTTP call to Groq. Converts every kind of failure into a clear AppError,
// so the rest of the app keeps working when AI is down.
async function callGroq(userPrompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        temperature: 0.2,                           // low = more consistent, less creative
        max_completion_tokens: 3000,                // includes the model's hidden reasoning
        // gpt-oss models "think" first; low effort keeps answers quick. Other models reject this field.
        ...(env.GROQ_MODEL.startsWith('openai/gpt-oss') && { reasoning_effort: 'low' }),
        response_format: { type: 'json_object' },   // ask Groq for valid JSON
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw new AppError(504, 'The AI service took too long to answer. Please try again.');
    throw new AppError(503, 'Could not reach the AI service. Scan results are still available.');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw new AppError(503, 'The AI service is busy (rate limit reached). Please try again in a minute.');
  if (res.status === 401 || res.status === 403) throw new AppError(503, 'The AI service is not configured correctly (API key rejected).');
  if (!res.ok) throw new AppError(502, `The AI service returned an error (HTTP ${res.status}).`);

  const body = await res.json().catch(() => null);
  return body?.choices?.[0]?.message?.content ?? '';
}

// Calls the AI and checks the answer is JSON in the expected shape.
// A malformed answer is retried once, then reported as 502.
async function generateJson(userPrompt, schema) {
  if (!env.GROQ_API_KEY) {
    throw new AppError(503, 'AI is not configured on the server (GROQ_API_KEY missing). Scan results are still available.');
  }

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const content = await callGroq(userPrompt);
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      continue; // not JSON at all → retry once
    }
    const result = schema.safeParse(parsed);
    if (result.success) return result.data;
  }
  throw new AppError(502, 'The AI returned an invalid response. Please try again.');
}

async function summarizeScan(scan) {
  const data = await generateJson(summaryPrompt(scan), summarySchema);
  return { ...data, model: env.GROQ_MODEL, generatedAt: new Date() };
}

async function explainFinding(finding, yamlSnippet) {
  const data = await generateJson(explainPrompt(finding, yamlSnippet), explanationSchema);
  return { ...data, model: env.GROQ_MODEL, generatedAt: new Date() };
}

async function answerQuestion(scan, question, history) {
  const data = await generateJson(askPrompt(scan, question, history), answerSchema);
  // Keep only rule IDs that really are in this scan, in case the AI made one up.
  const known = new Set(scan.findings.map((f) => f.ruleId));
  return { answer: data.answer, relatedRuleIds: [...new Set(data.relatedRuleIds)].filter((id) => known.has(id)) };
}

module.exports = { summarizeScan, explainFinding, answerQuestion, summarySchema, explanationSchema };
