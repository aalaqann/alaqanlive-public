/* eslint-disable react-hooks/rules-of-hooks */
"use client";

import { useState } from "react";
import Link from "next/link";

type RecommendedTask = {
  id: string;
  title: string;
  location: string | null;
  start_datetime: string | null;
  score: number;
  explanation: string;
};

export default function VolunteerPage() {
  const [userId, setUserId] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [bio, setBio] = useState<string>("");
  const [skills, setSkills] = useState<string>("");
  const [interests, setInterests] = useState<string>("");
  const [goals, setGoals] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const [tasks, setTasks] = useState<RecommendedTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const saveProfile = async () => {
    setProfileMessage(null);
    if (!userId || !name || !skills) {
      setProfileMessage("Укажите как минимум ID, имя и навыки.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/volunteer/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          name,
          bio,
          skills_text: skills,
          interests_text: interests,
          goals_text: goals
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Не удалось сохранить профиль");
      }
      setProfileMessage("Профиль сохранён. ИИ обновил векторное представление ваших навыков.");
    } catch (e) {
      setProfileMessage(e instanceof Error ? e.message : "Ошибка сохранения профиля");
    } finally {
      setSaving(false);
    }
  };

  const loadRecommendations = async () => {
    if (!userId) {
      setTasksError("Сначала укажите и сохраните ваш userId.");
      return;
    }
    setTasksError(null);
    setLoadingTasks(true);
    try {
      const res = await fetch(`/api/tasks/recommendations?volunteerId=${encodeURIComponent(userId)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Не удалось получить рекомендации");
      }
      setTasks(data.tasks as RecommendedTask[]);
    } catch (e) {
      setTasksError(e instanceof Error ? e.message : "Ошибка загрузки задач");
    } finally {
      setLoadingTasks(false);
    }
  };

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Кабинет волонтёра</h1>
          <p className="text-slate-700">
            Заполните навыки, интересы и цели — ИИ будет подбирать для вас задачи по смыслу, а не только по тегам.
          </p>
        </div>
        <Link href="/" className="text-sm text-slate-600 hover:text-emerald-700">
          ← На главную
        </Link>
      </div>

      <section className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Профиль навыков</h2>
            <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] uppercase tracking-wide text-emerald-700">
            Trust UI
          </span>
        </div>
        <p className="text-sm text-slate-700">
          Ваши ответы будут преобразованы в векторное представление. Именно его ИИ использует для semantic matching
          задач.
        </p>

        <div className="grid gap-3 md:grid-cols-2 text-sm">
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">Ваш userId (для демо можно ввести любой UUID)</label>
            <input
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="например, 550e8400-e29b-41d4-a716-446655440000"
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
            <label className="block text-xs text-slate-400">Имя</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
            <label className="block text-xs text-slate-400">Коротко о себе</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">Навыки (hard/soft)</label>
            <textarea
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              rows={2}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
              placeholder="Организация мероприятий, SMM, работа с детьми…"
            />
            <label className="block text-xs text-slate-400">Интересы</label>
            <textarea
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              rows={2}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
            <label className="block text-xs text-slate-400">Ваши цели как волонтёра</label>
            <textarea
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              rows={2}
              className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <button
          onClick={() => void saveProfile()}
          disabled={saving}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
        >
          {saving ? "Сохраняем…" : "Сохранить профиль и обновить embedding"}
        </button>

        {profileMessage && <p className="text-xs text-slate-300">{profileMessage}</p>}

        <p className="text-[11px] text-slate-500">
          ИИ не видит ваш e-mail или телефон, только этот текстовый профиль. На его основе строится вектор, который
          сравнивается с задачами по косинусному сходству.
        </p>
      </section>

      <section className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Рекомендованные задачи</h2>
          <button
            onClick={() => void loadRecommendations()}
            disabled={loadingTasks}
            className="rounded-md border border-emerald-500 px-3 py-1 text-xs font-medium text-emerald-700 disabled:opacity-40"
          >
            {loadingTasks ? "Подбираем…" : "Обновить список"}
          </button>
        </div>
        {tasksError && <p className="text-sm text-red-400">{tasksError}</p>}
        {tasks.length === 0 && !tasksError && (
          <p className="text-sm text-slate-600">
            Пока задач нет или профиль не сохранён. Сначала сохраните профиль, затем нажмите «Обновить список».
          </p>
        )}
        <div className="space-y-3">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-100">{task.title}</p>
                  <p className="text-xs text-slate-400">
                    {task.location ?? "Локация не указана"}{" "}
                    {task.start_datetime && `• старт: ${new Date(task.start_datetime).toLocaleString("ru-RU")}`}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div className="rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-300">
                    Совпадение {Math.round(task.score * 100)}%
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">рассчитано по embeddings (cosine similarity)</p>
                </div>
              </div>
              <p className="text-xs text-emerald-100">
                Объяснение ИИ: <span className="text-slate-100">{task.explanation}</span>
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

