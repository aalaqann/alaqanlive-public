import "dotenv/config";
import { query } from "../lib/db";
import { generateText } from "../lib/ai";

async function run() {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const { rows: tasks } = await query<{
    id: string;
    title: string;
    description_raw: string;
    meta_json: any;
    start_datetime: string | null;
  }>(
    `
    SELECT id, title, description_raw, meta_json, start_datetime
    FROM tasks
    WHERE status = 'published'
      AND start_datetime IS NOT NULL
      AND start_datetime BETWEEN $1 AND $2
    `,
    [now.toISOString(), in24h.toISOString()]
  );

  if (tasks.length === 0) {
    // eslint-disable-next-line no-console
    console.log("No upcoming tasks within 24h window.");
    return;
  }

  for (const task of tasks) {
    const { rows: countRows } = await query<{ needed: number; current: number }>(
      `
      SELECT
        COALESCE((meta_json->>'needed_volunteers')::int, 0) AS needed,
        (
          SELECT COUNT(*)::int
          FROM task_applications a
          WHERE a.task_id = tasks.id
            AND a.status IN ('pending', 'approved')
        ) AS current
      FROM tasks
      WHERE id = $1
      `,
      [task.id]
    );

    const stats = countRows[0];
    if (!stats || stats.needed <= 0 || stats.current >= stats.needed) continue;

    const shortage = stats.needed - stats.current;

    const { rows: volunteers } = await query<{ user_id: string; skills_text: string; interests_text: string; goals_text: string }>(
      `
      SELECT user_id, skills_text, interests_text, goals_text
      FROM volunteer_profiles
      LIMIT 5
      `
    );

    for (const v of volunteers) {
      const text = await generateText({
        systemInstruction:
          "Сформируй короткое уведомление волонтёру о срочной задаче. 1-2 предложения на русском, без эмодзи.",
        prompt: [
          "Задача:",
          task.title,
          task.description_raw,
          "",
          "Структурированное ТЗ:",
          JSON.stringify(task.meta_json ?? {}, null, 2),
          "",
          "Профиль волонтёра:",
          v.skills_text,
          v.interests_text,
          v.goals_text,
          "",
          `Нам не хватает примерно ${shortage} волонтёров.`,
          "Напиши приглашение с акцентом на срочность и соответствие навыков."
        ].join("\n"),
        temperature: 0.4
      });

      await query(
        `
        INSERT INTO notifications (user_id, type, payload)
        VALUES ($1, 'deadline_alert', $2)
        `,
        [v.user_id, { taskId: task.id, text }]
      );
    }
  }

  // eslint-disable-next-line no-console
  console.log("AI manager run completed.");
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

