# ATS LaTeX Resume Optimizer

A local prototype for tailoring a LaTeX resume to a job description without changing the resume format.

## Run

```bash
npm run dev
```

Then open:

```text
http://127.0.0.1:4173
```

## Gemini API Proxy

The app includes a local `/api/optimize` proxy so your Gemini API key does not live in frontend code.

```bash
GEMINI_API_KEY=your_key npm run dev
```

## Using .env

You can also create a `.env` file in this folder:

```text
GEMINI_API_KEY=your_key
```

Then run:

```bash
npm run dev
```

Optional model override:

```bash
GEMINI_API_KEY=your_key GEMINI_MODEL=gemini-2.5-flash npm run dev
```

Without `GEMINI_API_KEY`, the app falls back to the built-in local prototype engine. That makes the demo usable immediately while preserving the production architecture.
# ResumeOPT
