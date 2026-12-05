import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ai/metadata', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in environment secrets. Add a Gemini API key in Settings > Secrets to enable AI metadata drafting.',
      });
      return;
    }

    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath.trim() : '';
    const audience = typeof req.body?.audience === 'string' ? req.body.audience.trim() : 'Developers and creators';

    if (!topic) {
      res.status(400).json({ error: 'Provide a video topic or summary to generate metadata.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate YouTube upload metadata for a video.\nTopic: ${topic}\nSource file: ${filePath || 'videos/release.mp4'}\nTarget audience: ${audience}`,
        config: {
          systemInstruction:
            'You are a YouTube technical publishing editor. Return concise, search-friendly metadata adhering strictly to YouTube API limits: title under 95 characters, description under 1200 characters with clear section summary, and 6-10 relevant lowercase tags whose combined comma-joined length stays well under 400 characters.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Concise YouTube video title under 95 characters.',
              },
              description: {
                type: Type.STRING,
                description: 'Structured YouTube video description with summary and key takeaways.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '6 to 10 relevant tags.',
              },
            },
            required: ['title', 'description', 'tags'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        title?: string;
        description?: string;
        tags?: string[];
      };

      res.json({
        title: (parsed.title ?? '').slice(0, 100),
        description: (parsed.description ?? '').slice(0, 5000),
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 12) : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI metadata.';
      res.status(502).json({ error: message });
    }
  });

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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TubePipe Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
