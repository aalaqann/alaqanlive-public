import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { AIProviderError, generateText } from "@/lib/ai";

const BodySchema = z.object({
  taskId: z.string().uuid()
});

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { taskId } = parsed.data;

  try {
    const { rows: taskRows } = await query<{
      id: string;
      title: string;
      description_raw: string;
      meta_json: any;
      requirements_embedding: number[];
    }>("SELECT * FROM tasks WHERE id = $1", [taskId]);
    if (taskRows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    const task = taskRows[0];

    const { rows: volunteerRows } = await query<{
      user_id: string;
      name: string;
      bio: string | null;
      skills_text: string;
      interests_text: string;
      goals_text: string;
      score: number;
    }>(
      `
      SELECT
        u.id as user_id,
        u.name,
        u.bio,
        v.skills_text,
        v.interests_text,
        v.goals_text,
        1 - (v.skills_embedding <=> $1) AS score
      FROM volunteer_profiles v
      JOIN users u ON u.id = v.user_id
      WHERE v.skills_embedding IS NOT NULL
      ORDER BY v.skills_embedding <=> $1
      LIMIT 10
      `,
      [task.requirements_embedding]
    );

    const explanations = await Promise.all(
      volunteerRows.map(async (vol) => {
        return generateText({
          systemInstruction:
            "Объясни куратору, почему кандидат подходит под задачу. Строго по данным из задачи и профиля. 1-2 предложения.",
          prompt: [
            "Описание задачи:",
            task.description_raw,
            "",
            "Структурированное ТЗ:",
            JSON.stringify(task.meta_json ?? {}, null, 2),
            "",
            "Профиль волонтёра:",
            `Имя: ${vol.name}`,
            vol.bio ?? "",
            vol.skills_text,
            vol.interests_text,
            vol.goals_text
          ]
            .filter(Boolean)
            .join("\n")
        });
      })
    );

    const matches = volunteerRows.map((vol, idx) => ({
      userId: vol.user_id,
      name: vol.name,
      bio: vol.bio,
      score: vol.score,
      explanation: explanations[idx]
    }));

    return NextResponse.json({ matches });
  } catch (e) {
    if (e instanceof AIProviderError) {
      return NextResponse.json(
        { error: "AI provider is unavailable", details: e.message },
        { status: e.statusCode >= 400 ? e.statusCode : 503 }
      );
    }
    return NextResponse.json({ error: "Failed to perform matching" }, { status: 500 });
  }
}

