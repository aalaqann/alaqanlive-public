import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { AIProviderError, analyzeImageWithPrompt, generateJson } from "@/lib/ai";

const BodySchema = z.object({
  taskId: z.string().uuid(),
  volunteerId: z.string().uuid(),
  applicationId: z.string().uuid().optional(),
  imageUrl: z.string().url()
});

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { taskId, volunteerId, applicationId, imageUrl } = parsed.data;

  try {
    const { rows } = await query<{ description_raw: string; meta_json: any }>(
      "SELECT description_raw, meta_json FROM tasks WHERE id = $1",
      [taskId]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    const task = rows[0];

    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      return NextResponse.json({ error: "Unable to download image from URL" }, { status: 400 });
    }
    const mimeType = imageResponse.headers.get("content-type") ?? "image/jpeg";
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

    const visualAssessment = await analyzeImageWithPrompt({
      systemInstruction:
        "Ты проверяешь результат социальной задачи по фото. Опиши, что видно и насколько это соответствует ТЗ.",
      prompt: [
        "ТЗ задачи:",
        task.description_raw,
        "",
        "Структурированное ТЗ:",
        JSON.stringify(task.meta_json ?? {}, null, 2),
        "",
        "Сделай аккуратную оценку результата на изображении."
      ].join("\n"),
      imageBytes: imageBuffer,
      mimeType
    });

    const parsedResult = await generateJson<{ verdict: "approved" | "rejected"; comment: string }>({
      systemInstruction:
        "Верни строго JSON с полями verdict (approved|rejected) и comment, на основе анализа фото и требований.",
      prompt: [
        "Требования задачи:",
        task.description_raw,
        "",
        "Структурированное ТЗ:",
        JSON.stringify(task.meta_json ?? {}, null, 2),
        "",
        "Анализ фото моделью vision:",
        visualAssessment
      ].join("\n"),
      schema: {
        type: "object",
        properties: {
          verdict: { type: "string", enum: ["approved", "rejected"] },
          comment: { type: "string" }
        },
        required: ["verdict", "comment"],
        additionalProperties: false
      }
    });

    await query(
      `
      INSERT INTO task_verifications (task_id, volunteer_id, application_id, image_url, vision_verdict, vision_comment)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [taskId, volunteerId, applicationId ?? null, imageUrl, parsedResult.verdict, parsedResult.comment]
    );

    if (applicationId && parsedResult.verdict === "approved") {
      await query("UPDATE task_applications SET status = 'completed' WHERE id = $1", [applicationId]);
    }

    return NextResponse.json(parsedResult);
  } catch (e) {
    if (e instanceof AIProviderError) {
      return NextResponse.json(
        { error: "AI provider is unavailable", details: e.message },
        { status: e.statusCode >= 400 ? e.statusCode : 503 }
      );
    }
    return NextResponse.json({ error: "Failed to verify result" }, { status: 500 });
  }
}

