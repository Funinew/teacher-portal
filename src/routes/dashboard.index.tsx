import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, ClipboardList, Users, GraduationCap, BarChart3 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";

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
  const [perStudent, setPerStudent] = useState<{ name: string; Percent: number }[]>([]);
  const [attendancePie, setAttendancePie] = useState<{ name: string; value: number; color: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [t, s, m, studsRes, mksRes, attsRes] = await Promise.all([
        supabase.from("topics").select("*", { count: "exact", head: true }),
        supabase.from("students").select("*", { count: "exact", head: true }),
        supabase.from("marks").select("*", { count: "exact", head: true }),
        supabase.from("students").select("id, roll_no, name").order("roll_no"),
        supabase.from("marks").select("student_id, marks_obtained, total_marks"),
        supabase.from("attendance").select("status"),
      ]);
      setStats({ topics: t.count ?? 0, students: s.count ?? 0, marks: m.count ?? 0 });
      const studs = studsRes.data ?? [];
      const mks = mksRes.data ?? [];
      const atts = attsRes.data ?? [];

      const totals: Record<string, { got: number; max: number }> = {};
      mks.forEach((r) => {
        if (!totals[r.student_id]) totals[r.student_id] = { got: 0, max: 0 };
        totals[r.student_id].got += Number(r.marks_obtained);
        totals[r.student_id].max += Number(r.total_marks);
      });
      setPerStudent(
        studs.map((st) => {
          const t = totals[st.id];
          const pct = t && t.max ? Math.round((t.got / t.max) * 100) : 0;
          return { name: st.roll_no, Percent: pct };
        }),
      );

      const present = atts.filter((a) => a.status === "present").length;
      const absent = atts.filter((a) => a.status === "absent").length;
      const late = atts.filter((a) => a.status === "late").length;
      setAttendancePie([
        { name: "Present", value: present, color: "hsl(150 60% 45%)" },
        { name: "Absent", value: absent, color: "hsl(0 75% 55%)" },
        { name: "Late", value: late, color: "hsl(38 92% 55%)" },
      ]);
    })();
  }, [user]);

  const hasAttendance = useMemo(() => attendancePie.some((s) => s.value > 0), [attendancePie]);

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
              Computer Science Engineering · Batch 2024
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={BookOpen} label="Syllabus topics" value={stats.topics} />
        <StatCard icon={Users} label="Students" value={stats.students} />
        <StatCard icon={ClipboardList} label="Marks recorded" value={stats.marks} />
      </div>

      {perStudent.length > 0 && (
        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            <h3 className="text-base font-semibold text-foreground">Class performance overview</h3>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Overall % per student</p>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perStudent}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                  <Bar dataKey="Percent" fill="hsl(217 91% 55%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Attendance breakdown</p>
              {hasAttendance ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={attendancePie} dataKey="value" nameKey="name" outerRadius={90} label={(e: { name: string; value: number }) => `${e.name}: ${e.value}`}>
                      {attendancePie.map((entry) => (<Cell key={entry.name} fill={entry.color} />))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No attendance recorded yet</div>
              )}
            </div>
          </div>
        </Card>
      )}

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
