type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GenerateTextOptions = {
  systemInstruction?: string;
  prompt: string;
  model?: string;
  temperature?: number;
};

type GenerateVisionOptions = {
  systemInstruction?: string;
  prompt: string;
  imageBytes: Buffer;
  mimeType: string;
  model?: string;
};

type GenerateJsonOptions = {
  systemInstruction?: string;
  prompt: string;
  schema?: unknown;
  model?: string;
};

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export class AIProviderError extends Error {
  statusCode: number;
  provider: string;
  constructor(message: string, statusCode = 500, provider = "gemini") {
    super(message);
    this.statusCode = statusCode;
    this.provider = provider;
  }
}

function getGeminiApiKey(): string {
  const key = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!key) {
    throw new AIProviderError("AI ключ не настроен. Укажите GEMINI_API_KEY в .env.local", 500);
  }
  return key;
}

async function callGemini(model: string, body: unknown): Promise<any> {
  const key = getGeminiApiKey();
  const res = await fetch(`${GEMINI_BASE_URL}/${model}:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text();
    let parsedMessage = `Gemini error ${res.status}`;
    try {
      const parsed = JSON.parse(errText);
      parsedMessage = parsed?.error?.message ?? parsedMessage;
    } catch {
      parsedMessage = errText || parsedMessage;
    }
    throw new AIProviderError(parsedMessage, res.status);
  }
  return res.json();
}

function extractGeminiText(data: any): string {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts.map((p) => p?.text ?? "").join("").trim();
}

export async function generateText(options: GenerateTextOptions): Promise<string> {
  const data = await callGemini(options.model ?? "gemini-2.0-flash", {
    systemInstruction: options.systemInstruction
      ? { role: "system", parts: [{ text: options.systemInstruction }] }
      : undefined,
    contents: [{ role: "user", parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.3
    }
  });
  return extractGeminiText(data);
}

export async function generateJson<T = unknown>(options: GenerateJsonOptions): Promise<T> {
  const data = await callGemini(options.model ?? "gemini-2.0-flash", {
    systemInstruction: options.systemInstruction
      ? { role: "system", parts: [{ text: options.systemInstruction }] }
      : undefined,
    contents: [{ role: "user", parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: options.schema
    }
  });

  const raw = extractGeminiText(data);
  return JSON.parse(raw) as T;
}

export async function embedText(input: string): Promise<number[]> {
  const trimmed = input.trim();
  if (!trimmed) return [];
  const key = getGeminiApiKey();

  const res = await fetch(`${GEMINI_BASE_URL}/text-embedding-004:embedContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "models/text-embedding-004",
      content: { parts: [{ text: trimmed }] }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini embedding failed: ${res.status} ${errText}`);
  }
  const data = await res.json();
  const values = data?.embedding?.values;
  if (!Array.isArray(values)) throw new Error("Gemini embedding response has no values");
  return values as number[];
}

export async function analyzeImageWithPrompt(options: GenerateVisionOptions): Promise<string> {
  const imagePart: GeminiPart = {
    inlineData: {
      mimeType: options.mimeType,
      data: options.imageBytes.toString("base64")
    }
  };

  const data = await callGemini(options.model ?? "gemini-2.0-flash", {
    systemInstruction: options.systemInstruction
      ? { role: "system", parts: [{ text: options.systemInstruction }] }
      : undefined,
    contents: [{ role: "user", parts: [{ text: options.prompt }, imagePart] }],
    generationConfig: { temperature: 0.1 }
  });

  return extractGeminiText(data);
}
