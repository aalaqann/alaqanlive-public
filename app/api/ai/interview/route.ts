import { NextResponse } from "next/server";
import { z } from "zod";
import { AIProviderError, generateJson, generateText } from "@/lib/ai";

const InterviewRequestSchema = z.object({
  mode: z.enum(["ask", "finalize"]),
  history: z.array(
    z.object({
      role: z.enum(["organizer", "assistant"]),
      content: z.string()
    })
  ),
  language: z.enum(["ru", "en"]).default("ru")
});

const TaskSchema = z.object({
  title: z.string(),
  date: z.string().nullable(),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  location: z.string().nullable(),
  needed_volunteers: z.number().nullable(),
  hard_skills: z.array(z.string()),
  soft_skills: z.array(z.string()),
  equipment_provided: z.array(z.string()),
  equipment_to_bring: z.array(z.string()),
  age_limit: z.string().nullable(),
  description_for_volunteers: z.string()
});

export type StructuredTask = z.infer<typeof TaskSchema>;

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = InterviewRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
    }

    const { mode, history } = parsed.data;
    const historyText = history
      .map((m) => `${m.role === "organizer" ? "Куратор" : "AI"}: ${m.content}`)
      .join("\n");

    if (mode === "ask") {
      const answer = await generateText({
        systemInstruction:
          "Ты AI-интервьюер для социальных задач. Задай 1-2 уточняющих вопроса, чтобы собрать ТЗ " +
          "(дата, время, локация, число волонтёров, hard/soft skills, инвентарь, ограничения). " +
          "Не выдавай финальный JSON, только уточняющие вопросы и краткие комментарии.",
        prompt: `История диалога:\n${historyText}\n\nПродолжи интервью на русском.`,
        temperature: 0.2
      });
      return NextResponse.json({ reply: answer });
    }

    const rawJson = await generateJson<StructuredTask>({
      systemInstruction:
        "Преобразуй диалог куратора в структурированное ТЗ волонтерской задачи. " +
        "Выводи только валидный JSON на русском.",
      prompt: `История диалога:\n${historyText}\n\nСформируй финальное ТЗ.`,
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          date: { type: "string", nullable: true },
          start_time: { type: "string", nullable: true },
          end_time: { type: "string", nullable: true },
          location: { type: "string", nullable: true },
          needed_volunteers: { type: "number", nullable: true },
          hard_skills: { type: "array", items: { type: "string" } },
          soft_skills: { type: "array", items: { type: "string" } },
          equipment_provided: { type: "array", items: { type: "string" } },
          equipment_to_bring: { type: "array", items: { type: "string" } },
          age_limit: { type: "string", nullable: true },
          description_for_volunteers: { type: "string" }
        },
        required: [
          "title",
          "date",
          "start_time",
          "end_time",
          "location",
          "needed_volunteers",
          "hard_skills",
          "soft_skills",
          "equipment_provided",
          "equipment_to_bring",
          "age_limit",
          "description_for_volunteers"
        ],
        additionalProperties: false
      }
    });

    const parsedTask = TaskSchema.parse(rawJson);
    return NextResponse.json({ task: parsedTask });
  } catch (error) {
    if (error instanceof AIProviderError) {
      return NextResponse.json(
        {
          error: "AI provider is unavailable",
          details: error.message
        },
        { status: error.statusCode >= 400 ? error.statusCode : 503 }
      );
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Failed to parse model JSON" }, { status: 500 });
    }
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}

