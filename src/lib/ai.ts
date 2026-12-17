interface AIProviderResponse {
  text: string;
  provider: string;
}

/**
 * Calls whichever free AI API key is configured in server environment variables.
 * Prefers Groq (ultra-low latency) if GROQ_API_KEY is present, otherwise falls back to Gemini.
 */
export async function callFreeAI(systemPrompt: string, userPrompt: string): Promise<AIProviderResponse> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (groqKey) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Groq API error (${res.status}): ${errBody}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty response from Groq API");
    return { text: content, provider: "Groq (Llama 3.3 70B)" };
  }

  if (geminiKey) {
    const geminiModels = [
      { id: "gemini-3.5-flash-lite", label: "Google Gemini 3.5 Flash-Lite", timeoutMs: 12000 },
      { id: "gemini-3.1-flash-lite", label: "Google Gemini 3.1 Flash-Lite", timeoutMs: 12000 },
      { id: "gemini-3.8-flash", label: "Google Gemini 3.8 Flash", timeoutMs: 25000 },
    ];

    let lastError = "Gemini API request failed.";
    for (const model of geminiModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`;

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(model.timeoutMs),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json",
            },
          }),
        });

        if (!res.ok) {
          const errBody = await res.text();
          lastError = `Gemini API error (${res.status}): ${errBody}`;
          if (res.status === 429 || res.status === 503 || res.status >= 500) continue;
          throw new Error(lastError);
        }

        const data = await res.json();
        const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!content) {
          lastError = `Empty response from ${model.id}`;
          continue;
        }
        return { text: content, provider: model.label };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        lastError = msg;
        // Retry next fast fallback model on timeout / transient network errors
        if (msg.includes("Timeout") || msg.includes("AbortError") || msg.includes("fetch")) {
          continue;
        }
        throw err;
      }
    }

    throw new Error(lastError);
  }

  throw new Error(
    "No AI API key configured. Add GROQ_API_KEY or GEMINI_API_KEY to .env.local."
  );
}

export function extractJsonObject<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned) as T;
}
