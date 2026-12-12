import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ITAR_SERVER_GUARD = [
  /\bitar\b/i,
  /\bcategory\s*viii/i,
  /\bmil-std-1553b?\b/i,
  /\bmil-std-461g?\b/i,
  /\bthrust[\s-]?vectoring\b/i,
  /\bservo[\s-]?valve\b/i,
  /\btempest\b/i,
  /\bitar-act-902\b/i,
];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingClause {
  docId: string;
  section: string;
  heading: string;
  classification: string;
  content: string;
  combinedScore: number;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      cloudApiConfigured: hasKey,
      models: {
        standard: 'gemini-3.5-flash-lite',
        deepThinking: 'gemini-4-hydrogen',
      },
    });
  });

  app.post('/api/copilot/synthesize', async (req: Request, res: Response) => {
    const startMs = Date.now();
    const body = req.body as {
      query?: string;
      clauses?: IncomingClause[];
      deepThinking?: boolean;
    };

    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const clauses = Array.isArray(body.clauses) ? body.clauses : [];
    const deepThinking = Boolean(body.deepThinking);

    if (!query || clauses.length === 0) {
      res.status(400).json({ error: 'Query and retrieved clauses are required.' });
      return;
    }

    // Defense-in-depth server-side ITAR export-control block
    const hasItarClause = clauses.some((c) => c.classification === 'ITAR_EXPORT_CONTROLLED');
    const hasItarQuery = ITAR_SERVER_GUARD.some((rx) => rx.test(query));

    if (hasItarClause || hasItarQuery) {
      res.status(403).json({
        blocked: true,
        error:
          'Server Policy Gate blocked cloud LLM synthesis: ITAR_EXPORT_CONTROLLED data cannot egress to external endpoints.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server environment.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const contextBlock = clauses
      .map(
        (c) =>
          `[${c.docId} ${c.section}] (${c.classification}) ${c.heading}:\n${c.content}`
      )
      .join('\n\n');

    const systemInstruction = [
      'You are AeroSpec-Guard, an aerospace actuation engineering verification copilot.',
      'Answer ONLY using facts explicitly stated in the provided Retrieved Clauses.',
      'Every engineering number, tolerance, threshold, or requirement MUST include an inline citation formatted exactly as [Doc-ID §Section] (for example [ACT-780-SPEC §2.4]).',
      'Never invent specifications, part numbers, or limits not present in the context.',
      'Keep the answer crisp, authoritative, and concise (2 to 4 sentences).',
    ].join(' ');

    const userPrompt = `Engineering Query:\n${query}\n\nRetrieved Clauses:\n${contextBlock}`;
    const primaryModel = deepThinking ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite';

    const runSynthesis = async (modelName: string, useHighThinking: boolean) => {
      return ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config: {
          systemInstruction,
          ...(useHighThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description:
                  'Concise grounded aerospace engineering answer with inline [Doc-ID §Section] citations.',
              },
              citations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of exact [Doc-ID §Section] citations referenced.',
              },
              confidence: {
                type: Type.INTEGER,
                description: 'Grounding confidence score from 0 to 100.',
              },
            },
            required: ['answer', 'citations', 'confidence'],
          },
        },
      });
    };

    try {
      let modelUsed = primaryModel;
      let usedHighThinking = deepThinking;
      let response;

      try {
        response = await runSynthesis(primaryModel, deepThinking);
      } catch (primaryErr) {
        if (deepThinking) {
          // Gracefully fall back to fast free-tier gemini-3.5-flash-lite if gemini-4-hydrogen has a transient demand spike
          modelUsed = 'gemini-3.5-flash-lite';
          usedHighThinking = false;
          response = await runSynthesis('gemini-3.5-flash-lite', false);
        } else {
          throw primaryErr;
        }
      }

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        answer?: string;
        citations?: string[];
        confidence?: number;
      };

      const latencyMs = Date.now() - startMs;
      const estimatedTokens =
        response.usageMetadata?.totalTokenCount ??
        Math.round((userPrompt.length + (parsed.answer?.length ?? 0)) / 4);

      const normalizedCitations = Array.isArray(parsed.citations)
        ? parsed.citations.map((c) => {
            const trimmed = c.trim();
            return trimmed.startsWith('[') ? trimmed : `[${trimmed}]`;
          })
        : [];

      res.json({
        answer: parsed.answer ?? '',
        citations: normalizedCitations,
        confidence:
          typeof parsed.confidence === 'number'
            ? Math.min(100, Math.max(0, Math.round(parsed.confidence)))
            : 94,
        modelUsed,
        deepThinkingUsed: usedHighThinking,
        latencyMs,
        estimatedTokens,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream Gemini API request failed.';
      res.status(502).json({
        error: message,
        modelAttempted: primaryModel,
      });
    }
  });

  app.post('/api/agent/review', async (req: Request, res: Response) => {
    const body = req.body as {
      workflow?: 'concession' | 'compliance';
      summaryPayload?: string;
    };

    const summaryPayload =
      typeof body.summaryPayload === 'string' ? body.summaryPayload.trim() : '';

    if (!summaryPayload) {
      res.status(400).json({ error: 'summaryPayload is required.' });
      return;
    }

    if (ITAR_SERVER_GUARD.some((rx) => rx.test(summaryPayload))) {
      res.status(403).json({
        blocked: true,
        error: 'Server Policy Gate blocked cloud agent review for ITAR-restricted content.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server environment.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const systemInstruction =
      body.workflow === 'compliance'
        ? 'You are a DER (Designated Engineering Representative) reviewing an RTCA DO-178C DAL-A and S1000D actuator software audit. Provide a crisp 2-sentence engineering sign-off advisory referencing only the provided findings.'
        : 'You are a Principal Aerospace Stress & MRB Engineer reviewing a manufacturing concession triage report. Provide a crisp 2-sentence disposition advisory citing only the provided measurements and SOP clauses.';

    try {
      let modelUsed = 'gemini-4-hydrogen (ThinkingLevel.HIGH)';
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: summaryPayload,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          },
        });
      } catch {
        modelUsed = 'gemini-3.5-flash-lite';
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: summaryPayload,
          config: { systemInstruction },
        });
      }

      res.json({
        advisory: (response.text ?? '').trim(),
        modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini agent review failed.';
      res.status(502).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api')) {
        next();
        return;
      }
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroSpec-Guard server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AeroSpec-Guard server:', err);
  process.exit(1);
});
