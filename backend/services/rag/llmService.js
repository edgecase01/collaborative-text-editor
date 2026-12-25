import AppError from "../../errors/AppError.js";

const DEFAULT_MODELS = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
};

function buildSystemPrompt(contextChunks) {
  if (!contextChunks || contextChunks.length === 0) {
    return [
      "You are a helpful AI assistant inside a collaborative text editor room.",
      "No document content is currently indexed in this room.",
      "Let the user know if you cannot find relevant context in the room documents.",
    ].join(" ");
  }

  const formattedContext = contextChunks
    .map(
      (chunk, idx) =>
        `[Source ${idx + 1}: ${chunk.documentTitle}]\n${chunk.content}`
    )
    .join("\n\n---\n\n");

  return [
    "You are a helpful AI assistant inside a collaborative text editor room.",
    "Answer the user's question using the room document excerpts below whenever relevant.",
    "Cite document titles inline when referring to specific information.",
    "If the answer is not in the provided documents, say so clearly.",
    "",
    "=== ROOM DOCUMENT CONTEXT ===",
    formattedContext,
  ].join("\n");
}

function normalizeProvider(rawProvider) {
  const provider = (rawProvider || process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
  if (!DEFAULT_MODELS[provider]) {
    throw new AppError(400, `Unsupported AI provider "${provider}". Use gemini, openai, or groq.`);
  }
  return provider;
}

async function callGemini({ apiKey, model, systemPrompt, historyMessages, question }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  for (const msg of historyMessages) {
    contents.push({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    });
  }
  contents.push({ role: "user", parts: [{ text: question }] });

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data.error?.message || `Gemini API error (${res.status})`;
    throw new AppError(res.status === 401 || res.status === 403 ? 401 : 502, errMsg);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new AppError(502, "Gemini returned an empty response");
  }
  return text;
}

async function callOpenAICompatible({ endpoint, providerLabel, apiKey, model, systemPrompt, historyMessages, question }) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...historyMessages.map((msg) => ({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: msg.content,
    })),
    { role: "user", content: question },
  ];

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data.error?.message || `${providerLabel} API error (${res.status})`;
    throw new AppError(res.status === 401 || res.status === 403 ? 401 : 502, errMsg);
  }

  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new AppError(502, `${providerLabel} returned an empty response`);
  }
  return text;
}

export async function generateAnswer({
  provider: rawProvider,
  apiKey: rawApiKey,
  model: rawModel,
  question,
  contextChunks = [],
  historyMessages = [],
}) {
  const provider = normalizeProvider(rawProvider);
  const apiKey = (rawApiKey || process.env.AI_API_KEY || "").trim();
  if (!apiKey) {
    throw new AppError(400, "API key required. Add your own API key in AI Settings.");
  }

  const model = (rawModel || process.env.AI_MODEL || DEFAULT_MODELS[provider]).trim();
  const systemPrompt = buildSystemPrompt(contextChunks);
  const recentHistory = historyMessages.slice(-8);

  if (provider === "gemini") {
    return callGemini({ apiKey, model, systemPrompt, historyMessages: recentHistory, question });
  }
  if (provider === "openai") {
    return callOpenAICompatible({
      endpoint: "https://api.openai.com/v1/chat/completions",
      providerLabel: "OpenAI",
      apiKey,
      model,
      systemPrompt,
      historyMessages: recentHistory,
      question,
    });
  }
  return callOpenAICompatible({
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    providerLabel: "Groq",
    apiKey,
    model,
    systemPrompt,
    historyMessages: recentHistory,
    question,
  });
}
