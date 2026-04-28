import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, ClipboardList, Users, GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/dashboard/")({
  component: DashboardHome,
});

function StatCard({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number | string }) {
  return (
    <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{value}</p>
        </div>
        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl text-primary-foreground"
          style={{ background: "var(--gradient-primary)" }}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

function DashboardHome() {
  const { user, teacherId } = useAuth();
  const [stats, setStats] = useState({ topics: 0, students: 0, marks: 0 });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [t, s, m] = await Promise.all([
        supabase.from("topics").select("*", { count: "exact", head: true }),
        supabase.from("students").select("*", { count: "exact", head: true }),
        supabase.from("marks").select("*", { count: "exact", head: true }),
      ]);
      setStats({ topics: t.count ?? 0, students: s.count ?? 0, marks: m.count ?? 0 });
    })();
  }, [user]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div
        className="overflow-hidden rounded-2xl p-8 text-primary-foreground"
        style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Welcome back, {teacherId}</h2>
            <p className="mt-1 text-sm text-primary-foreground/85">
              Here's an overview of your portal activity.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={BookOpen} label="Syllabus topics" value={stats.topics} />
        <StatCard icon={Users} label="Students" value={stats.students} />
        <StatCard icon={ClipboardList} label="Marks recorded" value={stats.marks} />
      </div>

      <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <h3 className="text-lg font-semibold text-foreground">Quick guide</h3>
        <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
          <li className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">1</span>
            Open <strong className="text-foreground">Syllabus</strong> to add topics for each subject.
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">2</span>
            Open <strong className="text-foreground">Sessional</strong> to add students and enter their marks per subject.
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">3</span>
            All changes are saved securely and only visible to you.
          </li>
        </ul>
      </Card>
    </div>
  );
}
