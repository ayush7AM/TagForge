import { Router } from 'express';
import { annotateLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import { validate, annotateSchema } from '../middleware/validate.js';

const router = Router();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite';

const SYSTEM_PROMPT = `You are an expert NLP annotator for LLM training data.
Given text, return ONLY valid JSON (no markdown, no code fences, no extra text):
{
  "sentiment": "<positive|negative|neutral|mixed>",
  "intent": "<question|request|complaint|feedback>",
  "confidence": <0-100>,
  "reasoning": "<one sentence>"
}`;

/**
 * POST /api/annotate
 * Proxies text to OpenRouter (Gemini 2.5 Flash Lite) for annotation.
 * Requires auth, rate-limited, input-validated.
 */
router.post(
  '/',
  requireAuth,
  annotateLimiter,
  validate(annotateSchema),
  async (req, res) => {
    const { text } = req.validated;

    if (!OPENROUTER_API_KEY) {
      return res.status(500).json({ error: 'OpenRouter API key is not configured on the server.' });
    }

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'HTTP-Referer': 'https://tagforge.app',
          'X-Title': 'TagForge Annotation Studio',
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: text },
          ],
          max_tokens: 250,
          temperature: 0.1,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error(`OpenRouter API error (${response.status}):`, errorBody);
        return res.status(502).json({
          error: 'AI service returned an error',
          status: response.status,
        });
      }

      const data = await response.json();

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        console.error('Unexpected OpenRouter response format:', JSON.stringify(data));
        return res.status(502).json({ error: 'Unexpected response from AI service' });
      }

      const raw = data.choices[0].message.content
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();

      let labels;
      try {
        labels = JSON.parse(raw);
      } catch (parseErr) {
        console.error('Failed to parse AI response as JSON:', raw);
        return res.status(502).json({
          error: 'AI returned invalid JSON',
          raw: raw,
        });
      }

      // Validate the expected fields
      const result = {
        sentiment: ['positive', 'negative', 'neutral', 'mixed'].includes(labels.sentiment)
          ? labels.sentiment
          : 'neutral',
        intent: ['question', 'request', 'complaint', 'feedback'].includes(labels.intent)
          ? labels.intent
          : 'feedback',
        confidence: typeof labels.confidence === 'number'
          ? Math.min(100, Math.max(0, Math.round(labels.confidence)))
          : 70,
        reasoning: typeof labels.reasoning === 'string'
          ? labels.reasoning.slice(0, 200)
          : 'Auto-classified.',
        model: OPENROUTER_MODEL,
      };

      res.json(result);
    } catch (err) {
      console.error('Annotation proxy error:', err);
      res.status(500).json({ error: 'Internal server error during annotation' });
    }
  }
);

export default router;
