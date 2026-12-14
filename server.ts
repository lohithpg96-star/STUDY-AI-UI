import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

/**
 * Checks whether a real Gemini API key is configured in the server environment.
 * Never sends or exposes the API key to the client browser.
 */
function hasValidApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

/**
 * Creates a configured GoogleGenAI SDK instance for server-side calls.
 */
function getAiClient(): GoogleGenAI | null {
  if (!hasValidApiKey()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Check whether live Gemini AI is available on the server
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json({
      liveAiAvailable: hasValidApiKey(),
      model: MODEL_NAME,
    });
  });

  // 2. AI Study Assistant endpoint
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Live AI API key is not configured on this server.',
        code: 'AI_UNAVAILABLE',
      });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const style = typeof req.body?.style === 'string' ? req.body.style : 'general';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please provide a valid academic question (1 to 2000 characters).' });
      return;
    }

    const styleInstructions: Record<string, string> = {
      general: 'Provide a clear, structured, student-friendly academic answer with short headings and bullet points where helpful.',
      simple: 'Explain the concept in plain, beginner-friendly terms using an everyday analogy and short sentences.',
      examples: 'Focus on 2 to 3 concrete worked examples with step-by-step reasoning that a college student can follow.',
      summary: 'Provide a concise exam-ready revision summary using bullet points and a 2-sentence key takeaway.',
    };

    const systemInstruction = [
      'You are StudyMate AI, a calm, clear, and accurate university study tutor.',
      styleInstructions[style] || styleInstructions.general,
      'Format answers cleanly using plain text, short section titles, numbered steps, or "- " bullet points. Keep responses focused, accurate, and under 320 words unless a worked derivation requires slightly more.',
    ].join(' ');

    try {
      const validHistory = history.filter(
        (item: unknown): item is { role: string; text: string } =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { text?: unknown }).text === 'string' &&
          ((item as { role?: unknown }).role === 'user' || (item as { role?: unknown }).role === 'assistant')
      );

      const contents = [
        ...validHistory.map((item: { role: string; text: string }) => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.text.slice(0, 1200) }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI returned an empty response. Please try again.' });
        return;
      }

      res.json({
        reply,
        source: 'live',
        model: MODEL_NAME,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reach AI service.';
      console.error('[StudyMate AI /api/ai/chat]', errMsg);
      res.status(502).json({
        error: 'Unable to reach the AI service right now.',
        code: 'AI_REQUEST_FAILED',
      });
    }
  });

  // 3. Smart Notes Generator endpoint (structured JSON)
  app.post('/api/ai/notes', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Live AI API key is not configured on this server.',
        code: 'AI_UNAVAILABLE',
      });
      return;
    }

    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'General Studies';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const depth = req.body?.depth === 'detailed' ? 'detailed' : 'concise';

    if (!topic || topic.length > 200) {
      res.status(400).json({ error: 'Please enter a valid topic (1 to 200 characters).' });
      return;
    }

    const prompt = `Create ${depth === 'detailed' ? 'detailed exam-preparation' : 'concise revision'} study notes for a university student on the topic "${topic}" under the subject "${subject}". Include a crisp overview, 5 important points, 4 key definitions, and 2 concrete examples.`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an academic study note generator. Produce accurate, clean, textbook-quality structured university study notes.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Clear study note heading for the topic' },
              subject: { type: Type.STRING, description: 'Academic subject name' },
              overview: { type: Type.STRING, description: 'Short 2 to 4 sentence summary of the topic' },
              importantPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of 4 to 6 key takeaways',
              },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    meaning: { type: Type.STRING },
                  },
                },
                description: 'Key terms and their definitions',
              },
              examples: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                },
                description: 'Concrete worked or real-world examples',
              },
            },
          },
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw);

      res.json({
        notes: parsed,
        source: 'live',
        model: MODEL_NAME,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unable to generate notes.';
      console.error('[StudyMate AI /api/ai/notes]', errMsg);
      res.status(502).json({
        error: 'Unable to generate AI notes right now.',
        code: 'AI_REQUEST_FAILED',
      });
    }
  });

  // 4. Quiz Generator endpoint (structured JSON)
  app.post('/api/ai/quiz', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Live AI API key is not configured on this server.',
        code: 'AI_UNAVAILABLE',
      });
      return;
    }

    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'Data Structures';
    const difficulty = ['Easy', 'Medium', 'Hard'].includes(req.body?.difficulty)
      ? req.body.difficulty
      : 'Medium';
    const focusTopic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 140) : '';

    const prompt = focusTopic
      ? `Generate 5 ${difficulty.toLowerCase()}-difficulty multiple-choice university quiz questions on "${focusTopic}" within ${subject}. Each question must have exactly 4 distinct options, a valid correctIndex (0 to 3), and a clear 1 to 2 sentence explanation.`
      : `Generate 5 ${difficulty.toLowerCase()}-difficulty multiple-choice university quiz questions on ${subject}. Each question must have exactly 4 distinct options, a valid correctIndex (0 to 3), and a clear 1 to 2 sentence explanation.`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a university exam question writer. Ensure every question is unambiguous, factually accurate, has exactly 4 options, and correctIndex strictly matches the right option.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Malformed quiz payload');
      }

      res.json({
        quiz: parsed,
        source: 'live',
        model: MODEL_NAME,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unable to generate quiz.';
      console.error('[StudyMate AI /api/ai/quiz]', errMsg);
      res.status(502).json({
        error: 'Unable to generate AI quiz right now.',
        code: 'AI_REQUEST_FAILED',
      });
    }
  });

  // Mount Vite middleware in development, or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
