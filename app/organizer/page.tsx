"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type TaskRow = {
  id: string;
  title: string;
  start_datetime: string | null;
  location: string | null;
  status: string;
};

export default function OrganizerPage() {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/tasks/list");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "Не удалось загрузить задачи");
        }
        setTasks(data.tasks as TaskRow[]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки задач");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Кабинет куратора</h1>
          <p className="text-slate-700">
            Создавайте задачи через диалог с ИИ и просматривайте объяснимый semantic matching волонтёров.
          </p>
        </div>
        <Link href="/" className="text-sm text-slate-600 hover:text-emerald-700">
          ← На главную
        </Link>
      </div>

      <section className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Новая задача через AI-интервьюер</h2>
            <p className="text-sm text-slate-700">
              Напишите задачу одним абзацем, ИИ сам задаст уточняющие вопросы и соберёт структурированное ТЗ.
            </p>
          </div>
          <Link
            href="/organizer/new-task"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
          >
            Запустить диалог
          </Link>
        </div>
      </section>

      <section className="glass rounded-xl p-5 space-y-3">
        <h2 className="text-lg font-medium">Активные задачи</h2>
        {loading && <p className="text-sm text-slate-600">Загружаем задачи…</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        {!loading && !error && tasks.length === 0 && (
          <p className="text-sm text-slate-600">
            Пока нет задач. Создайте первую через AI-интервьюер, затем сохраните её в БД.
          </p>
        )}
        <div className="space-y-2">
          {tasks.map((task) => (
            <Link
              key={task.id}
              href={`/organizer/task/${task.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-emerald-100 bg-white/80 p-3 text-sm hover:border-emerald-400"
            >
              <div>
                  <p className="font-medium text-slate-900">{task.title}</p>
                  <p className="text-xs text-slate-600">
                  {task.location ?? "Локация не указана"}{" "}
                  {task.start_datetime && `• старт: ${new Date(task.start_datetime).toLocaleString("ru-RU")}`}
                </p>
              </div>
              <div className="text-right text-xs">
                <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] uppercase tracking-wide text-emerald-700">
                  {task.status}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

