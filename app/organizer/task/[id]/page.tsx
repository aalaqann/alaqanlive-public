"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Task = {
  id: string;
  title: string;
  description_raw: string;
  meta_json: any;
  start_datetime: string | null;
  end_datetime: string | null;
  location: string | null;
  status: string;
};

type MatchRow = {
  userId: string;
  name: string;
  bio: string | null;
  score: number;
  explanation: string;
};

export default function OrganizerTaskPage() {
  const params = useParams();
  const id = params?.id as string;

  const [task, setTask] = useState<Task | null>(null);
  const [loadingTask, setLoadingTask] = useState(true);
  const [taskError, setTaskError] = useState<string | null>(null);

  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/tasks/${id}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "Не удалось загрузить задачу");
        }
        setTask(data.task as Task);
      } catch (e) {
        setTaskError(e instanceof Error ? e.message : "Ошибка загрузки задачи");
      } finally {
        setLoadingTask(false);
      }
    };
    if (id) void load();
  }, [id]);

  const loadMatches = async () => {
    setMatchesError(null);
    setLoadingMatches(true);
    try {
      const res = await fetch("/api/tasks/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: id })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Не удалось выполнить matching");
      }
      setMatches(data.matches as MatchRow[]);
    } catch (e) {
      setMatchesError(e instanceof Error ? e.message : "Ошибка matching");
    } finally {
      setLoadingMatches(false);
    }
  };

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Задача куратора</h1>
          <p className="text-slate-300">
            Просмотр ТЗ в структуре JSON и explainable semantic matching волонтёров.
          </p>
        </div>
        <Link href="/organizer" className="text-sm text-slate-300 hover:text-emerald-400">
          ← Ко всем задачам
        </Link>
      </div>

      {loadingTask && <p className="text-sm text-slate-400">Загружаем задачу…</p>}
      {taskError && <p className="text-sm text-red-400">{taskError}</p>}

      {task && (
        <>
          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">{task.title}</h2>
                <p className="text-xs text-slate-400">
                  {task.location ?? "Локация не указана"}{" "}
                  {task.start_datetime && `• старт: ${new Date(task.start_datetime).toLocaleString("ru-RU")}`}
                </p>
              </div>
              <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300">
                {task.status}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div className="space-y-2">
                <p className="text-xs text-slate-400">Сырое описание куратора</p>
                <p className="rounded-md bg-slate-950/50 p-2 text-slate-100">{task.description_raw}</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-400">Структурированное ТЗ (JSON)</p>
                  <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300">
                    Trust UI
                  </span>
                </div>
                <pre className="max-h-52 overflow-y-auto rounded-md bg-slate-950/60 p-2 text-[11px] text-slate-200">
                  {JSON.stringify(task.meta_json ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">Semantic matching волонтёров</h2>
              <button
                onClick={() => void loadMatches()}
                disabled={loadingMatches}
                className="rounded-md border border-emerald-500 px-3 py-1 text-xs font-medium text-emerald-300 disabled:opacity-40"
              >
                {loadingMatches ? "Считаем…" : "Обновить matching"}
              </button>
            </div>
            <p className="text-sm text-slate-300">
              Векторы задачи и профилей волонтёров сравниваются по косинусному сходству. Каждому кандидату ИИ даёт
              объяснение, почему он подходит.
            </p>
            {matchesError && <p className="text-sm text-red-400">{matchesError}</p>}
            {matches.length === 0 && !matchesError && (
              <p className="text-sm text-slate-400">
                Пока подходящих профилей нет или matching не запущен. Нажмите «Обновить matching».
              </p>
            )}
            <div className="space-y-3">
              {matches.map((m) => (
                <div
                  key={m.userId}
                  className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-100">{m.name}</p>
                      {m.bio && <p className="text-xs text-slate-400">{m.bio}</p>}
                    </div>
                    <div className="text-right text-xs">
                      <div className="rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-300">
                        Совпадение {Math.round(m.score * 100)}%
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">рассчитано по embeddings (cosine similarity)</p>
                    </div>
                  </div>
                  <p className="text-xs text-emerald-100">
                    Объяснение ИИ: <span className="text-slate-100">{m.explanation}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

