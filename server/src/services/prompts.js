// All text we send to the AI lives here, so it is easy to read and review.
//
// Design:
//  - The SYSTEM prompt sets fixed ground rules (the rules engine decides; AI only explains).
//  - The USER prompt contains only the data needed: findings, and for one finding
//    a masked YAML snippet. Secrets are already replaced by ******** before this point.
//  - We ask for ONE JSON object with exact keys, then validate it with zod (aiService).

const SYSTEM_PROMPT = `You are the assistant inside KubeSense, a tool that checks Kubernetes YAML before deployment.
A deterministic rules engine has ALREADY analysed the YAML. Your job is only to explain its results.

Ground rules:
1. Use ONLY the findings and YAML given to you. Do not add new findings, and never change a severity or score.
2. Never invent application-specific values: health-check paths, ports, image tags, CPU/memory amounts,
   hostnames. Use clear placeholders such as <HEALTH_PATH>, <PORT>, <IMAGE_TAG>, <CPU_REQUEST>, <MEMORY_REQUEST>
   and say that the user must replace them.
3. Values shown as ******** are masked secrets. Never guess or reconstruct them.
4. Write for a developer who is new to Kubernetes: short sentences, no hype.
5. Reply with a single JSON object only — no markdown, no text outside the JSON.`;

const MAX_FINDINGS_IN_SUMMARY = 40;

function compactFinding(f) {
  return {
    ruleId: f.ruleId,
    severity: f.severity,
    category: f.category,
    title: f.title,
    resource: `${f.resourceKind}/${f.resourceName}`,
    container: f.container || undefined,
    line: f.line,
    description: f.description,
  };
}

function summaryPrompt(scan) {
  const findings = scan.findings.slice(0, MAX_FINDINGS_IN_SUMMARY).map(compactFinding);
  const data = {
    scores: scan.scores,
    severityCounts: scan.severityCounts,
    resources: scan.resources.map((r) => `${r.kind}/${r.name}`),
    estimatedMonthlyCost: { amount: scan.cost?.monthlyCost, currency: scan.cost?.currency, incomplete: scan.cost?.incomplete },
    findings,
    findingsNotShown: Math.max(0, scan.findings.length - findings.length),
  };

  return `Summarise this KubeSense scan for the developer.

Scan data (JSON):
${JSON.stringify(data, null, 2)}

Return JSON with exactly these keys:
{
  "summary": "2-4 sentences: overall health and the most important problems",
  "topRisks": ["up to 5 short items, most severe first, each naming the resource"],
  "nextSteps": ["up to 5 concrete actions, in the order to do them"]
}`;
}

const MAX_SNIPPET_CHARS = 4000;

function explainPrompt(finding, yamlSnippet) {
  const snippet = yamlSnippet ? yamlSnippet.slice(0, MAX_SNIPPET_CHARS) : '(not available)';
  return `Explain this single KubeSense finding.

Finding (JSON):
${JSON.stringify({ ...compactFinding(finding), impact: finding.impact, recommendation: finding.recommendation }, null, 2)}

The resource's YAML (secrets masked):
---
${snippet}
---

Return JSON with exactly these keys:
{
  "explanation": "what the problem is, in plain language (2-4 sentences)",
  "whyItMatters": "what could go wrong in production (1-3 sentences)",
  "howToFix": "step-by-step fix (short)",
  "exampleYaml": "a SHORT YAML fragment showing only the fix, using placeholders for app-specific values; empty string if not applicable",
  "caveats": "anything the user must check or adjust (e.g. replace placeholders); empty string if none"
}`;
}

module.exports = { SYSTEM_PROMPT, summaryPrompt, explainPrompt };
