// fetch is mocked in every test: no real network calls to Groq.
const AppError = require('../../src/utils/AppError');

const scan = {
  scores: { overall: 60, reliability: 80, security: 70, cost: 90 },
  severityCounts: { Critical: 1, High: 0, Medium: 1, Low: 0 },
  resources: [{ kind: 'Pod', name: 'priv' }],
  cost: { monthlyCost: 10, currency: 'USD', incomplete: false },
  findings: [
    { ruleId: 'SEC-002', severity: 'Critical', category: 'Security', title: 'Privileged container', resourceKind: 'Pod', resourceName: 'priv', line: 10, description: 'x' },
  ],
};

const goodSummary = { summary: 'One critical issue.', topRisks: ['Privileged container in Pod/priv'], nextSteps: ['Remove privileged: true'] };

function groqReply(content, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => ({ choices: [{ message: { content } }] }) };
}

let aiService;
beforeEach(() => {
  jest.resetModules();
  global.fetch = jest.fn();
  aiService = require('../../src/services/aiService');
});
afterAll(() => {
  delete global.fetch;
});

describe('aiService.summarizeScan', () => {
  it('returns validated JSON from the AI', async () => {
    global.fetch.mockResolvedValueOnce(groqReply(JSON.stringify(goodSummary)));
    const result = await aiService.summarizeScan(scan);
    expect(result).toMatchObject(goodSummary);
    expect(result.model).toBe('test-model');

    // The request asked for JSON mode and included the system prompt.
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[0].role).toBe('system');
  });

  it('retries once on malformed output, then succeeds', async () => {
    global.fetch
      .mockResolvedValueOnce(groqReply('Sure! Here is your summary...'))
      .mockResolvedValueOnce(groqReply(JSON.stringify(goodSummary)));
    await expect(aiService.summarizeScan(scan)).resolves.toMatchObject(goodSummary);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('gives 502 when the AI keeps returning the wrong shape', async () => {
    global.fetch.mockResolvedValue(groqReply(JSON.stringify({ text: 'wrong keys' })));
    await expect(aiService.summarizeScan(scan)).rejects.toMatchObject({ statusCode: 502 });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('gives 503 on rate limit (429)', async () => {
    global.fetch.mockResolvedValue(groqReply('', 429));
    await expect(aiService.summarizeScan(scan)).rejects.toMatchObject({ statusCode: 503, message: expect.stringMatching(/rate limit/) });
  });

  it('gives 502 on a server error from the AI', async () => {
    global.fetch.mockResolvedValue(groqReply('', 500));
    await expect(aiService.summarizeScan(scan)).rejects.toMatchObject({ statusCode: 502 });
  });

  it('gives 503 when the network fails', async () => {
    global.fetch.mockRejectedValue(new TypeError('fetch failed'));
    await expect(aiService.summarizeScan(scan)).rejects.toMatchObject({ statusCode: 503 });
  });

  it('gives 504 when the AI takes longer than the timeout', async () => {
    // A fake fetch that only ends when our AbortController fires.
    global.fetch.mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    await expect(aiService.summarizeScan(scan)).rejects.toMatchObject({ statusCode: 504 });
  });

  it('gives 503 without calling the AI when no API key is configured', async () => {
    jest.resetModules();
    const saved = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = '';
    const noKeyService = require('../../src/services/aiService');
    process.env.GROQ_API_KEY = saved;

    const err = await noKeyService.summarizeScan(scan).catch((e) => e);
    expect(err.statusCode).toBe(503);
    expect(err.message).toMatch(/not configured/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('errors are AppErrors (so their message is shown to the user)', async () => {
    jest.resetModules();
    global.fetch = jest.fn().mockResolvedValue(groqReply('', 429));
    const freshService = require('../../src/services/aiService');
    const FreshAppError = require('../../src/utils/AppError');
    const err = await freshService.summarizeScan(scan).catch((e) => e);
    expect(err).toBeInstanceOf(FreshAppError);
    expect(AppError).toBeDefined();
  });
});
