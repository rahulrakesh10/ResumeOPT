import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const root = join(process.cwd(), "public");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function buildPrompt(resumeLatex, jobDescription) {
  return `Optimize this LaTeX resume for the job description.

Rules:
- Return strict JSON only with keys: optimizedLatexBase64, keywords, changes, warnings. Put the complete optimized LaTeX in optimizedLatexBase64 as base64-encoded UTF-8, not raw LaTeX.
- Do not invent employers, degrees, metrics, tools, dates, titles, or experience.
- Preserve LaTeX structure, section order, commands, spacing style, and contact details.
- Only revise summary text, bullet wording, and skills ordering/grouping.
- Mirror exact job-description terminology where truthful.
- Keep every bullet grounded in the original resume.
- Add warnings for any important job requirement that is not supported by the resume.

LaTeX resume:
${resumeLatex}

Job description:
${jobDescription}`;
}

function parseJsonText(text) {
  const cleaned = text.replace(/^```json\s*|\s*```$/g, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : cleaned);
}

async function optimizeWithGemini(resumeLatex, jobDescription) {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "You are a precise resume editor for ATS optimization. Preserve truthfulness and LaTeX structure. Return strict JSON only. Return base64-encoded LaTeX in optimizedLatexBase64 so JSON cannot be broken by LaTeX backslashes or newlines."
            }
          ]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(resumeLatex, jobDescription) }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              optimizedLatexBase64: { type: "STRING" },
              keywords: { type: "ARRAY", items: { type: "STRING" } },
              changes: { type: "ARRAY", items: { type: "STRING" } },
              warnings: { type: "ARRAY", items: { type: "STRING" } }
            },
            required: ["optimizedLatexBase64", "keywords", "changes", "warnings"]
          }
        }
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  const parsed = parseJsonText(text);
  if (parsed.optimizedLatexBase64 && !parsed.optimizedLatex) {
    parsed.optimizedLatex = Buffer.from(parsed.optimizedLatexBase64, "base64").toString("utf8");
    delete parsed.optimizedLatexBase64;
  }
  return parsed;
}


async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = normalize(decodeURIComponent(requested)).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(root, safePath);

  try {
    const file = await readFile(filePath);
    res.writeHead(200, { "content-type": mimeTypes[extname(filePath)] || "application/octet-stream" });
    res.end(file);
  } catch {
    sendJson(res, 404, { error: "Not found" });
  }
}

createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/optimize") {
      const body = JSON.parse(await readBody(req));
      const resumeLatex = String(body.resumeLatex || "");
      const jobDescription = String(body.jobDescription || "");

      if (!resumeLatex.trim() || !jobDescription.trim()) {
        sendJson(res, 400, { error: "Resume LaTeX and job description are required." });
        return;
      }

      const aiResult = await optimizeWithGemini(resumeLatex, jobDescription);
      if (!aiResult) {
        sendJson(res, 200, { mode: "local", result: null });
        return;
      }

      sendJson(res, 200, { mode: "gemini", result: aiResult });
      return;
    }

    if (req.method === "GET") {
      await serveStatic(req, res);
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unexpected server error" });
  }
}).listen(port, host, () => {
  console.log(`ATS LaTeX optimizer running at http://${host}:${port}`);
  if (process.env.GEMINI_API_KEY) {
    console.log(`Using Gemini provider (${process.env.GEMINI_MODEL || "gemini-2.5-flash"}).`);
  } else {
    console.log("No LLM API key is set, so the app will use local prototype optimization.");
  }
});
