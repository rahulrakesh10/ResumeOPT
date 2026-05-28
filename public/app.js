const resumeInput = document.querySelector("#resumeInput");
const jobInput = document.querySelector("#jobInput");
const outputLatex = document.querySelector("#outputLatex");
const diffView = document.querySelector("#diffView");
const optimizeButton = document.querySelector("#optimize");
const loadDemoButton = document.querySelector("#loadDemo");
const copyButton = document.querySelector("#copyOutput");
const scoreText = document.querySelector("#score");
const meterFill = document.querySelector("#meterFill");
const statusText = document.querySelector("#statusText");
const panels = {
  keywords: document.querySelector("#keywordsPanel"),
  changes: document.querySelector("#changesPanel"),
  warnings: document.querySelector("#warningsPanel")
};

const demoResume = String.raw`\documentclass[10pt]{article}
\usepackage[margin=0.65in]{geometry}
\begin{document}

\begin{center}
{\Large Rahul Rakesh}\\
Toronto, ON | rahul@example.com | linkedin.com/in/rahul
\end{center}

\section*{Summary}
Product-minded software engineer with experience building web applications, internal tools, and data workflows for fast-moving teams.

\section*{Experience}
\textbf{Software Engineer, Northstar Labs} \hfill 2022--Present
\begin{itemize}
  \item Built React interfaces for operations teams, improving daily task completion speed by 28\%.
  \item Created Node.js services that connected customer data across internal systems.
  \item Worked with product and design partners to ship features from discovery through launch.
\end{itemize}

\textbf{Frontend Developer, Maple Cloud} \hfill 2020--2022
\begin{itemize}
  \item Developed TypeScript components and reusable UI patterns for a B2B dashboard.
  \item Improved API error handling and page load performance for reporting workflows.
  \item Wrote tests for critical user flows and helped review pull requests.
\end{itemize}

\section*{Skills}
JavaScript, TypeScript, React, Node.js, Express, SQL, PostgreSQL, REST APIs, Jest, Git, Figma

\end{document}`;

const demoJob = `Senior Frontend Engineer

We are looking for a Senior Frontend Engineer to build customer-facing SaaS workflows with React, TypeScript, and modern design systems. You will collaborate cross-functionally with product managers, designers, and backend engineers.

Required qualifications:
- Strong React and TypeScript experience
- Experience building reusable component libraries or design systems
- Ability to improve frontend performance, accessibility, and reliability
- Familiarity with Node.js, REST APIs, SQL, and analytics workflows
- Testing experience with Jest or similar frameworks
- Clear written communication and ownership from discovery through launch`;

const stopwords = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "the",
  "with",
  "for",
  "from",
  "that",
  "this",
  "you",
  "your",
  "will",
  "have",
  "has",
  "our",
  "into",
  "their",
  "they",
  "to",
  "of",
  "in",
  "on",
  "or",
  "as",
  "by",
  "be",
  "we",
  "is",
  "an",
  "a"
]);

const phrasePatterns = [
  "React",
  "TypeScript",
  "JavaScript",
  "Python",
  "Java",
  "Go",
  "Node.js",
  "Express.js",
  "REST APIs",
  "API design",
  "SQL",
  "PostgreSQL",
  "Azure SQL",
  "Django REST",
  "AWS",
  "Azure Functions",
  "Docker",
  "CI/CD",
  "Jest",
  "SaaS",
  "design systems",
  "component libraries",
  "frontend performance",
  "accessibility",
  "reliability",
  "low latency",
  "high throughput",
  "monitoring",
  "evaluation",
  "analytics workflows",
  "cross-functional",
  "product managers",
  "ML teams",
  "backend engineers",
  "written communication",
  "ownership",
  "driver mindset",
  "bias toward action",
  "discovery through launch",
  "customer-facing",
  "user-facing",
  "web development",
  "system design fundamentals",
  "system design",
  "data systems",
  "real-time systems",
  "real-time AI systems",
  "production AI systems",
  "AI-powered developer tools",
  "AI-powered customer interactions",
  "AI agents",
  "LLMs",
  "agentic coding workflows"
];

function normalizeText(text) {
  return text.toLowerCase().replace(/[^a-z0-9+#. ]+/g, " ");
}

function includesTerm(text, term) {
  return normalizeText(text).includes(normalizeText(term));
}

function extractKeywords(jobDescription) {
  const foundPhrases = phrasePatterns.filter((term) => includesTerm(jobDescription, term));
  const words = normalizeText(jobDescription)
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopwords.has(word));

  const counts = new Map();
  for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);

  const frequentWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([word]) => word.replace(/\b\w/g, (letter) => letter.toUpperCase()));

  return [...new Set([...foundPhrases, ...frequentWords])].slice(0, 22);
}

function keywordScore(text, keywords) {
  if (!keywords.length) return 0;
  const matched = keywords.filter((term) => includesTerm(text, term)).length;
  return Math.round((matched / keywords.length) * 100);
}

function replaceLine(line, replacements, changes) {
  for (const item of replacements) {
    if (item.when.test(line)) {
      changes.push(item.change);
      return item.with;
    }
  }
  return line;
}

function splitSkillLine(line) {
  const match = line.match(/^(\s*(?:\\textbf\{[^}]+:\}\s*)?)(.*?)(\s*\\\\\s*)?$/);
  if (!match || !match[2].includes(",")) return null;
  return {
    prefix: match[1],
    body: match[2],
    suffix: match[3] || ""
  };
}

function reorderSkills(line, keywords, fullResume = "") {
  const parsed = splitSkillLine(line);
  if (!parsed) return line;

  const skills = parsed.body
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);

  if (skills.length < 3) return line;

  const ranked = [...skills].sort((a, b) => {
    const aScore = keywords.some((term) => includesTerm(a, term) || includesTerm(term, a)) ? 1 : 0;
    const bScore = keywords.some((term) => includesTerm(b, term) || includesTerm(term, b)) ? 1 : 0;
    return bScore - aScore || a.localeCompare(b);
  });

  const supportedAdditions = [
    ["API Design", /api design|restful api|rest api|structured error handling|input validation/i],
    ["System Design", /system design|architecture|server-side game state|transaction-safe|schema design/i],
    ["Performance Optimization", /performance|latency|throughput|load times|response times/i],
    ["Reliable Systems", /reliability|uptime|monitoring|graceful reconnection|idempotent|race conditions/i],
    ["Real-Time Systems", /real-time|socket\.io|sub-100ms|heartbeat/i],
    ["Data-Intensive Applications", /data systems|sql|postgresql|azure sql|schema|queries|relational/i],
    ["User-Facing Applications", /react|react native|frontend|ui|ux|web applications|healthcare platform/i],
    ["AI-Powered Products", /ai healthcare|ai-powered|structured outputs|downstream features/i]
  ];

  const additions = supportedAdditions
    .filter(([label, supportPattern]) => {
      const wanted = keywords.some((term) => includesTerm(label, term) || includesTerm(term, label));
      const alreadyListed = skills.some((skill) => includesTerm(skill, label) || includesTerm(label, skill));
      return wanted && !alreadyListed && supportPattern.test(fullResume);
    })
    .map(([label]) => label);

  return `${parsed.prefix}${[...ranked, ...additions.slice(0, 3)].join(", ")}${parsed.suffix}`;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function injectBeforeSentenceEnd(text, phrase) {
  if (includesTerm(text, phrase)) return text;
  return text.replace(/(\.)(\s*)$/, `, ${phrase}$1$2`);
}

function applyBulletRules(content, keywords) {
  let updated = content;
  const applied = [];

  const rules = [
    {
      name: "real-time system language",
      support: /real-time|socket\.io|sub-100ms|heartbeat|game state|reconnection/i,
      wanted: /real-time|low latency|reliability|throughput/i,
      phrase: "emphasizing real-time systems, low latency, and reliability at scale"
    },
    {
      name: "production-ready ownership language",
      support: /end-to-end|requirements|system design|ci\/cd|deployment|deployed|production-grade/i,
      wanted: /production-ready|ownership|end-to-end|driver mindset|shipping solutions/i,
      phrase: "owning production-ready delivery from requirements through deployment"
    },
    {
      name: "API and system design language",
      support: /restful api|rest api|api design|structured error|input validation|versioning|authentication|jwt/i,
      wanted: /api design|system design|backend systems|maintainable systems/i,
      phrase: "strengthening API design, backend system design, and maintainability"
    },
    {
      name: "data systems language",
      support: /postgresql|azure sql|sql|schema|indexed|queries|relational|data models/i,
      wanted: /data systems|data-intensive|high throughput|scale/i,
      phrase: "supporting data-intensive workflows, query efficiency, and scalable system behavior"
    },
    {
      name: "AI product language",
      support: /ai healthcare|healthcare platform|structured outputs|third-party apis|downstream features|form pre-filling/i,
      wanted: /ai-powered|llms|ai agents|production ai|customer interactions/i,
      phrase: "connecting AI-powered product workflows with user-facing application features"
    },
    {
      name: "user-facing product language",
      support: /react|react native|frontend|website|web applications|ui|ux|engagement|seo/i,
      wanted: /user-facing|customer interactions|web development|frontend/i,
      phrase: "improving user-facing product quality and web application performance"
    },
    {
      name: "monitoring and continuous improvement language",
      support: /uptime|monitoring|heartbeat|performance|load times|response times|optimization/i,
      wanted: /monitoring|continuous improvement|reliability|performance/i,
      phrase: "with monitoring-minded reliability and continuous performance improvement"
    }
  ];

  for (const rule of rules) {
    const jobWantsRule = keywords.some((term) => rule.wanted.test(term));
    if (jobWantsRule && rule.support.test(updated) && !includesTerm(updated, rule.phrase)) {
      updated = injectBeforeSentenceEnd(updated, rule.phrase);
      applied.push(rule.name);
      break;
    }
  }

  return { content: updated, applied };
}

function rewriteLatexItem(line, keywords) {
  const macroMatch = line.match(/^(\s*\\resumeItem\{)(.*)(\}\s*)$/);
  if (macroMatch) {
    const result = applyBulletRules(macroMatch[2], keywords);
    return {
      line: `${macroMatch[1]}${result.content}${macroMatch[3]}`,
      applied: result.applied
    };
  }

  const itemMatch = line.match(/^(\s*\\item(?:\\small)?\{?)(.*?)(\}?\s*)$/);
  if (itemMatch && itemMatch[2].trim()) {
    const result = applyBulletRules(itemMatch[2], keywords);
    return {
      line: `${itemMatch[1]}${result.content}${itemMatch[3]}`,
      applied: result.applied
    };
  }

  return { line, applied: [] };
}

function addSummaryIfMissing(resumeLatex, keywords, changes) {
  if (/\\section\*?\{Summary\}/i.test(resumeLatex)) return resumeLatex;
  const wantsAi = keywords.some((term) => /ai|llm|agent|real-time|backend|user-facing/i.test(term));
  if (!wantsAi) return resumeLatex;

  const summary = [
    "\\section{Summary}",
    "\\small Software engineer building user-facing web applications, backend APIs, and real-time data-intensive systems with React, TypeScript, Node.js, Python, SQL, Docker, and cloud deployment experience. Strong focus on API design, system design fundamentals, low-latency performance, reliability, and end-to-end ownership.\\normalsize",
    ""
  ].join("\n");

  changes.push("Added a concise Summary section aligned to user-facing products, backend systems, real-time systems, API design, reliability, and ownership.");
  return resumeLatex.replace(/(% ---------- Education ----------\s*)/, `${summary}\n$1`);
}

function localOptimize(resumeLatex, jobDescription) {
  const keywords = extractKeywords(jobDescription);
  const changes = [];
  const warnings = [];
  let optimizedLatex = addSummaryIfMissing(resumeLatex, keywords, changes);

  const lines = optimizedLatex.split("\n");
  let inSkills = false;
  const optimized = lines.map((line) => {
    if (/\\section\*?\{Technical Skills\}|\\section\*?\{Skills\}/.test(line)) {
      inSkills = true;
      return line;
    }

    if (inSkills) {
      if (/^\\end\{document\}/.test(line) || /^\\section/.test(line)) {
        inSkills = false;
      } else if (line.includes(",")) {
        const reordered = reorderSkills(line, keywords, resumeLatex);
        if (reordered !== line) {
          changes.push("Reordered and expanded skills to surface job-matching languages, API design, system design, real-time systems, and reliability signals.");
          return reordered;
        }
      }
    }

    const rewritten = rewriteLatexItem(line, keywords);
    if (rewritten.line !== line) {
      rewritten.applied.forEach((name) => changes.push(`Enhanced a bullet with ${name} from the job description.`));
      return rewritten.line;
    }

    return line;
  });

  optimizedLatex = optimized.join("\n");

  for (const term of keywords) {
    if (!includesTerm(optimizedLatex, term) && /go|ml teams|llms|ai agents|ai-powered developer tools|agentic coding workflows/i.test(term)) {
      warnings.push(`"${term}" appears important in the job description but is weakly supported in the resume.`);
    }
  }

  return {
    optimizedLatex,
    keywords,
    changes: [...new Set(changes)],
    warnings
  };
}

function renderKeywords(keywords, resumeLatex) {
  if (!keywords.length) {
    panels.keywords.innerHTML = '<p class="empty-state">No keywords found yet.</p>';
    return;
  }

  panels.keywords.innerHTML = `<ul class="keyword-list">${keywords
    .map((term) => {
      const matched = includesTerm(resumeLatex, term);
      return `<li class="keyword-item ${matched ? "is-matched" : "is-gap"}"><strong>${escapeHtml(term)}</strong><span>${matched ? "Matched" : "Gap"}</span></li>`;
    })
    .join("")}</ul>`;
}

function renderList(panel, items, empty, warning = false) {
  if (!items.length) {
    panel.innerHTML = `<p class="empty-state">${empty}</p>`;
    return;
  }
  panel.innerHTML = `<ul class="plain-list ${warning ? "warning" : ""}">${items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("")}</ul>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDiff(original, optimized) {
  const originalLines = original.split("\n");
  const optimizedLines = optimized.split("\n");
  const max = Math.max(originalLines.length, optimizedLines.length);
  const rows = [];

  for (let index = 0; index < max; index += 1) {
    const before = originalLines[index] ?? "";
    const after = optimizedLines[index] ?? "";
    if (before === after) {
      rows.push(`<div class="diff-line same"><span class="diff-marker"> </span><span>${escapeHtml(after)}</span></div>`);
    } else {
      if (before) {
        rows.push(`<div class="diff-line removed"><span class="diff-marker">-</span><span>${escapeHtml(before)}</span></div>`);
      }
      if (after) {
        rows.push(`<div class="diff-line added"><span class="diff-marker">+</span><span>${escapeHtml(after)}</span></div>`);
      }
    }
  }

  diffView.innerHTML = rows.join("");
}

function setScore(score) {
  scoreText.textContent = `${score}%`;
  meterFill.style.width = `${score}%`;
}

async function requestOptimization(resumeLatex, jobDescription) {
  const response = await fetch("/api/optimize", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ resumeLatex, jobDescription })
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Optimization failed.");
  }

  const data = await response.json();
  if (data.result) return { ...data.result, mode: data.mode };
  return { ...localOptimize(resumeLatex, jobDescription), mode: "local" };
}

async function optimize() {
  const resumeLatex = resumeInput.value.trim();
  const jobDescription = jobInput.value.trim();

  if (!resumeLatex || !jobDescription) {
    statusText.textContent = "Paste both a LaTeX resume and job description first.";
    return;
  }

  optimizeButton.disabled = true;
  optimizeButton.textContent = "Optimizing";
  statusText.textContent = "Extracting job keywords and rewriting supported resume language...";

  try {
    const result = await requestOptimization(resumeLatex, jobDescription);
    outputLatex.value = result.optimizedLatex;
    renderKeywords(result.keywords || [], result.optimizedLatex);
    renderList(panels.changes, result.changes || [], "No wording changes were needed.");
    renderList(panels.warnings, result.warnings || [], "No unsupported keyword gaps detected.", true);
    renderDiff(resumeLatex, result.optimizedLatex);
    setScore(keywordScore(result.optimizedLatex, result.keywords || []));
    statusText.textContent =
      result.mode === "gemini"
        ? "Optimized with Gemini via the local API proxy."
        : "Optimized with the local prototype engine. Add GEMINI_API_KEY to use Gemini through the proxy.";
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    optimizeButton.disabled = false;
    optimizeButton.textContent = "Optimize";
  }
}

loadDemoButton.addEventListener("click", () => {
  resumeInput.value = demoResume;
  jobInput.value = demoJob;
  outputLatex.value = "";
  diffView.innerHTML = "";
  renderKeywords(extractKeywords(demoJob), demoResume);
  renderList(panels.changes, [], "Run optimization to see changed resume lines.");
  renderList(panels.warnings, [], "Run optimization to see unsupported keyword gaps.", true);
  setScore(keywordScore(demoResume, extractKeywords(demoJob)));
  statusText.textContent = "Demo loaded. Run Optimize to produce targeted LaTeX.";
});

optimizeButton.addEventListener("click", optimize);

copyButton.addEventListener("click", async () => {
  if (!outputLatex.value.trim()) {
    statusText.textContent = "There is no optimized LaTeX to copy yet.";
    return;
  }
  await navigator.clipboard.writeText(outputLatex.value);
  statusText.textContent = "Optimized LaTeX copied.";
});

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
    Object.values(panels).forEach((panel) => panel.classList.remove("active"));
    button.classList.add("active");
    panels[button.dataset.tab].classList.add("active");
  });
});

document.querySelectorAll(".toggle").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".toggle").forEach((toggle) => toggle.classList.remove("active"));
    button.classList.add("active");
    const showDiff = button.dataset.view === "diff";
    outputLatex.hidden = showDiff;
    diffView.hidden = !showDiff;
  });
});

renderKeywords([], "");
renderList(panels.changes, [], "Run optimization to see changed resume lines.");
renderList(panels.warnings, [], "Run optimization to see unsupported keyword gaps.", true);
