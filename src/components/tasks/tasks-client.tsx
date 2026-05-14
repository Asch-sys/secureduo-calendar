"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Check, ListChecks, NotebookPen, ShoppingCart, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteLocalTask, listLocalTasks, saveLocalTask, type LocalTaskRecord } from "@/lib/storage/indexed-db";
import { cn } from "@/lib/utils";

const taskKinds = [
  { value: "task", label: "À faire", icon: ListChecks },
  { value: "shopping", label: "Courses", icon: ShoppingCart },
  { value: "note", label: "Note", icon: NotebookPen },
] as const;

type TaskKind = (typeof taskKinds)[number]["value"];

export function TasksClient() {
  const [tasks, setTasks] = useState<LocalTaskRecord[]>([]);
  const [kind, setKind] = useState<TaskKind>("task");
  const [busy, setBusy] = useState(true);

  async function refresh() {
    setBusy(true);
    try {
      setTasks(await listLocalTasks());
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh().catch(() => setBusy(false));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const details = String(data.get("details") ?? "").trim();
    const dueDate = String(data.get("dueDate") ?? "").trim();

    if (!title) return;

    const now = new Date().toISOString();
    await saveLocalTask({
      id: crypto.randomUUID(),
      kind,
      title,
      details: details || undefined,
      dueDate: dueDate || undefined,
      done: false,
      createdAt: now,
      updatedAt: now,
    });
    form.reset();
    setKind("task");
    await refresh();
  }

  async function toggleTask(task: LocalTaskRecord) {
    await saveLocalTask({ ...task, done: !task.done, updatedAt: new Date().toISOString() });
    await refresh();
  }

  async function removeTask(id: string) {
    await deleteLocalTask(id);
    await refresh();
  }

  const grouped = useMemo(
    () => taskKinds.map((item) => ({ ...item, tasks: tasks.filter((task) => task.kind === item.value) })),
    [tasks]
  );

  return (
    <main className="w-full px-4 pb-24 py-3 md:pb-28 lg:px-6 xl:pb-8">
      <div className="mx-auto grid w-full max-w-7xl gap-3 xl:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Tâches</CardTitle>
            <CardDescription>Notes, listes et choses à faire, gardées sur cet appareil.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={onSubmit}>
              <div className="grid grid-cols-3 gap-2">
                {taskKinds.map((item) => {
                  const Icon = item.icon;
                  const active = kind === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      className={cn(
                        "flex h-10 items-center justify-center gap-2 rounded-md border px-2 text-sm font-semibold transition-colors",
                        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"
                      )}
                      onClick={() => setKind(item.value)}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="hidden sm:inline xl:hidden 2xl:inline">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="title">Titre</Label>
                <Input id="title" name="title" placeholder="Ex. Acheter du café" />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="details">Détails</Label>
                <Textarea id="details" name="details" placeholder="Notes rapides, liste, contexte..." rows={5} />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="dueDate">Date optionnelle</Label>
                <Input id="dueDate" name="dueDate" type="date" />
              </div>

              <Button type="submit" className="w-full">
                Ajouter
              </Button>
            </form>
          </CardContent>
        </Card>

        <section className="grid min-w-0 gap-3 lg:grid-cols-3">
          {grouped.map((group) => {
            const Icon = group.icon;
            return (
              <Card key={group.value} className="min-w-0 shadow-none">
                <CardHeader className="p-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="h-4 w-4 text-primary" />
                    {group.label}
                  </CardTitle>
                  <CardDescription>{group.tasks.length} élément{group.tasks.length > 1 ? "s" : ""}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2 p-4 pt-0">
                  {busy && <p className="rounded-md border border-border bg-background p-3 text-sm text-muted-foreground">Chargement...</p>}
                  {!busy && group.tasks.length === 0 && (
                    <p className="rounded-md border border-border bg-background p-3 text-sm text-muted-foreground">Rien pour le moment.</p>
                  )}
                  {group.tasks.map((task) => (
                    <article key={task.id} className={cn("rounded-md border border-border bg-background p-3", task.done && "opacity-60")}>
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          className="flex min-w-0 items-start gap-2 text-left"
                          onClick={() => toggleTask(task)}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                              task.done ? "border-primary bg-primary text-primary-foreground" : "border-border"
                            )}
                            aria-hidden="true"
                          >
                            {task.done && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span className="min-w-0">
                            <span className={cn("block truncate text-sm font-semibold", task.done && "line-through")}>{task.title}</span>
                            {task.dueDate && <span className="mt-0.5 block text-xs text-primary">{formatTaskDate(task.dueDate)}</span>}
                          </span>
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          aria-label="Supprimer"
                          onClick={() => removeTask(task.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      {task.details && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{task.details}</p>}
                    </article>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </section>
      </div>
    </main>
  );
}

function formatTaskDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}
