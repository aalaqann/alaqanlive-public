import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { AIProviderError, generateText } from "@/lib/ai";

const QuerySchema = z.object({
  volunteerId: z.string().uuid()
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const data = Object.fromEntries(searchParams.entries());
  const parsed = QuerySchema.safeParse(data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query params" }, { status: 400 });
  }
  const { volunteerId } = parsed.data;

  try {
    const { rows: volunteerRows } = await query<{
      skills_text: string;
      interests_text: string;
      goals_text: string;
      skills_embedding: number[];
    }>(
      "SELECT skills_text, interests_text, goals_text, skills_embedding FROM volunteer_profiles WHERE user_id = $1",
      [volunteerId]
    );

    if (volunteerRows.length === 0 || !volunteerRows[0].skills_embedding) {
      return NextResponse.json({ tasks: [] });
    }

    const embedding = volunteerRows[0].skills_embedding;

    const { rows: taskRows } = await query<{
      id: string;
      title: string;
      location: string | null;
      start_datetime: string | null;
      description_raw: string;
      meta_json: any;
      score: number;
    }>(
      `
        SELECT
          id,
          title,
          location,
          start_datetime,
          description_raw,
          meta_json,
          1 - (requirements_embedding <=> $1) AS score
        FROM tasks
        WHERE status = 'published' AND requirements_embedding IS NOT NULL
        ORDER BY requirements_embedding <=> $1
        LIMIT 10
      `,
      [embedding]
    );

    const explanations = await Promise.all(
      taskRows.map(async (task) => {
        return generateText({
          systemInstruction:
            "Объясни волонтёру, почему задача ему подходит. Используй только текст задачи и профиль. 1-2 предложения.",
          prompt: [
            "Описание задачи:",
            task.description_raw,
            "",
            "Структурированное ТЗ:",
            JSON.stringify(task.meta_json ?? {}, null, 2),
            "",
            "Профиль волонтёра:",
            volunteerRows[0].skills_text,
            volunteerRows[0].interests_text,
            volunteerRows[0].goals_text
          ]
            .filter(Boolean)
            .join("\n")
        });
      })
    );

    const tasks = taskRows.map((task, idx) => ({
      id: task.id,
      title: task.title,
      location: task.location,
      start_datetime: task.start_datetime,
      score: task.score,
      explanation: explanations[idx]
    }));

    return NextResponse.json({ tasks });
  } catch (e) {
    if (e instanceof AIProviderError) {
      return NextResponse.json(
        { error: "AI provider is unavailable", details: e.message },
        { status: e.statusCode >= 400 ? e.statusCode : 503 }
      );
    }
    return NextResponse.json({ error: "Failed to load recommendations" }, { status: 500 });
  }
}

