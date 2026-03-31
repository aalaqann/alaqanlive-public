import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { AIProviderError, generateText } from "@/lib/ai";

const BodySchema = z.object({
  taskId: z.string().uuid(),
  question: z.string().min(1)
});

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { taskId, question } = parsed.data;

  try {
    const { rows } = await query<{
      description_raw: string;
      meta_json: any;
      messages: { content: string }[];
    }>(
      `
      SELECT
        t.description_raw,
        t.meta_json,
        COALESCE(
          (
            SELECT json_agg(json_build_object('content', m.content) ORDER BY m.created_at)
            FROM task_messages m
            WHERE m.task_id = t.id
          ),
          '[]'
        ) AS messages
      FROM tasks t
      WHERE t.id = $1
      `,
      [taskId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const task = rows[0];
    const messagesText = (task.messages ?? [])
      .map((m) => m.content)
      .join("\n---\n");

    const contextParts = [
      "СЫРОЕ ОПИСАНИЕ ЗАДАЧИ:",
      task.description_raw,
      "",
      "СТРУКТУРИРОВАННОЕ ТЗ (JSON):",
      JSON.stringify(task.meta_json ?? {}, null, 2),
      "",
      messagesText ? "ВОПРОСЫ И ОТВЕТЫ ПО ЗАДАЧЕ:" : "",
      messagesText
    ].filter(Boolean);

    const context = contextParts.join("\n");

    const answer = await generateText({
      systemInstruction:
        "Ты ассистент волонтёра. Отвечай только на основе контекста задачи. " +
        'Если данных в контексте нет, ответь ровно: "Организатор этого не указал. Лучше уточнить у него напрямую."',
      prompt: `КОНТЕКСТ ЗАДАЧИ:\n${context}\n\nВопрос волонтёра: ${question}`,
      temperature: 0.1
    });

    return NextResponse.json({
      answer,
      contextPreview: context.slice(0, 8000)
    });
  } catch (e) {
    if (e instanceof AIProviderError) {
      return NextResponse.json(
        { error: "AI provider is unavailable", details: e.message },
        { status: e.statusCode >= 400 ? e.statusCode : 503 }
      );
    }
    return NextResponse.json({ error: "Failed to answer question" }, { status: 500 });
  }
}

