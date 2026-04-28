import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Loader2, Save, ClipboardList, X, Download, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/dashboard/sessional")({
  component: SessionalPage,
});

type Student = { id: string; roll_no: string; name: string };
type SubjectMeta = { subject: string; total: number };
type MarkRow = { student_id: string; subject: string; marks_obtained: number; total_marks: number };

function SessionalPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<SubjectMeta[]>([]);
  const [marks, setMarks] = useState<Record<string, { obtained: number; total: number }>>({});
  // dirty[studentId-subject] = true
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // forms
  const [rollNo, setRollNo] = useState("");
  const [studentName, setStudentName] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newTotal, setNewTotal] = useState(100);

  const cellKey = (sid: string, subj: string) => `${sid}::${subj}`;

  const load = async () => {
    setLoading(true);
    const [{ data: studs, error: e1 }, { data: tops, error: e2 }, { data: mks, error: e3 }] = await Promise.all([
      supabase.from("students").select("id, roll_no, name").order("roll_no"),
      supabase.from("topics").select("subject"),
      supabase.from("marks").select("student_id, subject, marks_obtained, total_marks"),
    ]);
    if (e1 || e2 || e3) toast.error((e1 || e2 || e3)?.message ?? "Load failed");

    setStudents(studs ?? []);

    // Subjects come from syllabus topics + any subject already in marks
    const subjMap = new Map<string, number>();
    (tops ?? []).forEach((t) => subjMap.set(t.subject, 100));
    (mks ?? []).forEach((m) => subjMap.set(m.subject, Number(m.total_marks)));
    setSubjects(Array.from(subjMap.entries()).map(([subject, total]) => ({ subject, total })));

    const map: Record<string, { obtained: number; total: number }> = {};
    (mks ?? []).forEach((m) => {
      map[cellKey(m.student_id, m.subject)] = {
        obtained: Number(m.marks_obtained),
        total: Number(m.total_marks),
      };
    });
    setMarks(map);
    setDirty({});
    setLoading(false);
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const addStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !rollNo.trim() || !studentName.trim()) {
      toast.error("Roll no. and name are required");
      return;
    }
    const { error } = await supabase.from("students").insert({
      teacher_id: user.id,
      roll_no: rollNo.trim(),
      name: studentName.trim(),
    });
    if (error) toast.error(error.message);
    else {
      setRollNo("");
      setStudentName("");
      toast.success("Student added");
      load();
    }
  };

  const removeStudent = async (id: string) => {
    const { error } = await supabase.from("students").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Student removed");
      load();
    }
  };

  const addSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const s = newSubject.trim();
    if (!s) return;
    if (subjects.find((x) => x.subject === s)) {
      toast.error("Subject already added");
      return;
    }
    setSubjects((prev) => [...prev, { subject: s, total: Math.max(1, newTotal) }]);
    setNewSubject("");
    setNewTotal(100);
  };

  const removeSubject = (subj: string) => {
    setSubjects((prev) => prev.filter((x) => x.subject !== subj));
  };

  const updateMark = (sid: string, subj: string, value: string, total: number) => {
    const num = value === "" ? 0 : Number(value);
    if (Number.isNaN(num) || num < 0) return;
    setMarks((prev) => ({
      ...prev,
      [cellKey(sid, subj)]: { obtained: num, total },
    }));
    setDirty((prev) => ({ ...prev, [cellKey(sid, subj)]: true }));
  };

  const saveAll = async () => {
    if (!user) return;
    const rows: MarkRow[] = [];
    Object.keys(dirty).forEach((key) => {
      const [student_id, subject] = key.split("::");
      const cell = marks[key];
      if (!cell) return;
      rows.push({
        student_id,
        subject,
        marks_obtained: cell.obtained,
        total_marks: cell.total,
      });
    });
    if (rows.length === 0) {
      toast.info("Nothing to save");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("marks")
      .upsert(
        rows.map((r) => ({ ...r, teacher_id: user.id, updated_at: new Date().toISOString() })),
        { onConflict: "student_id,subject" },
      );
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`Saved ${rows.length} mark${rows.length === 1 ? "" : "s"}`);
      setDirty({});
    }
  };

  const dirtyCount = useMemo(() => Object.keys(dirty).length, [dirty]);

  const [chartStudent, setChartStudent] = useState<string>("");

  const exportCsv = () => {
    if (students.length === 0 || subjects.length === 0) {
      toast.error("Nothing to export");
      return;
    }
    const header = ["Roll No", "Name", ...subjects.flatMap((s) => [`${s.subject} (/${s.total})`, `${s.subject} %`]), "Total", "Total Max", "Overall %"];
    const rows = students.map((st) => {
      let got = 0;
      let max = 0;
      const cells = subjects.flatMap((s) => {
        const c = marks[cellKey(st.id, s.subject)];
        const o = c?.obtained ?? 0;
        const t = c?.total ?? s.total;
        got += o;
        max += t;
        const pct = t ? ((o / t) * 100).toFixed(1) : "0.0";
        return [String(o), pct];
      });
      const overall = max ? ((got / max) * 100).toFixed(1) : "0.0";
      return [st.roll_no, st.name, ...cells, String(got), String(max), overall];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sessional-marks-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const activeStudentId = chartStudent || students[0]?.id;
  const chartData = useMemo(() => {
    if (!activeStudentId) return [];
    return subjects.map((s) => {
      const c = marks[cellKey(activeStudentId, s.subject)];
      const obtained = c?.obtained ?? 0;
      const total = c?.total ?? s.total;
      return {
        subject: s.subject,
        Obtained: obtained,
        Total: total,
        Percent: total ? Math.round((obtained / total) * 100) : 0,
      };
    });
  }, [activeStudentId, subjects, marks]);

  const PIE_COLORS = ["hsl(217 91% 55%)", "hsl(199 89% 60%)", "hsl(238 75% 65%)", "hsl(173 70% 45%)", "hsl(262 70% 60%)", "hsl(32 90% 55%)", "hsl(340 75% 60%)", "hsl(150 60% 45%)"];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Sessional</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage students and record marks per subject.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="mr-2 h-4 w-4" />Export CSV
          </Button>
          <Button onClick={saveAll} disabled={saving || dirtyCount === 0}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save changes {dirtyCount > 0 && `(${dirtyCount})`}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <h3 className="mb-4 text-sm font-semibold text-foreground">Add student</h3>
          <form onSubmit={addStudent} className="grid gap-3 sm:grid-cols-[120px_1fr_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="roll">Roll no.</Label>
              <Input id="roll" value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sname">Name</Label>
              <Input id="sname" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
            </div>
            <Button type="submit"><Plus className="mr-2 h-4 w-4" />Add</Button>
          </form>
        </Card>

        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <h3 className="mb-4 text-sm font-semibold text-foreground">Add subject column</h3>
          <form onSubmit={addSubject} className="grid gap-3 sm:grid-cols-[1fr_120px_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="newsubj">Subject</Label>
              <Input id="newsubj" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} placeholder="e.g. Physics" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total">Total marks</Label>
              <Input id="total" type="number" min={1} value={newTotal} onChange={(e) => setNewTotal(Number(e.target.value))} />
            </div>
            <Button type="submit" variant="secondary"><Plus className="mr-2 h-4 w-4" />Add</Button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">
            Subjects from your <strong>Syllabus</strong> appear automatically.
          </p>
        </Card>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : students.length === 0 || subjects.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="h-6 w-6" />
          </div>
          <p className="mt-4 font-medium text-foreground">
            {students.length === 0 ? "Add a student to begin" : "Add a subject column to begin"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            You need at least one student and one subject to record marks.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  <th className="sticky left-0 z-10 w-20 border-b border-border bg-secondary/50 px-4 py-3 text-left font-semibold text-foreground">Roll</th>
                  <th className="sticky left-20 z-10 min-w-[180px] border-b border-border bg-secondary/50 px-4 py-3 text-left font-semibold text-foreground">Student</th>
                  {subjects.map((s) => (
                    <th key={s.subject} className="min-w-[140px] border-b border-l border-border px-3 py-3 text-left font-semibold text-foreground">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div>{s.subject}</div>
                          <div className="text-xs font-normal text-muted-foreground">/ {s.total}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSubject(s.subject)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Remove ${s.subject}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                  <th className="border-b border-l border-border px-3 py-3 text-right font-semibold text-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st, idx) => (
                  <tr key={st.id} className={idx % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                    <td className="sticky left-0 z-10 border-b border-border bg-inherit px-4 py-2 font-medium text-foreground">{st.roll_no}</td>
                    <td className="sticky left-20 z-10 border-b border-border bg-inherit px-4 py-2 text-foreground">{st.name}</td>
                    {subjects.map((s) => {
                      const k = cellKey(st.id, s.subject);
                      const cell = marks[k];
                      const isDirty = dirty[k];
                      return (
                        <td key={s.subject} className="border-b border-l border-border px-2 py-1.5">
                          <Input
                            type="number"
                            min={0}
                            max={s.total}
                            value={cell?.obtained ?? ""}
                            onChange={(e) => updateMark(st.id, s.subject, e.target.value, s.total)}
                            placeholder="—"
                            className={`h-9 ${isDirty ? "border-primary ring-1 ring-primary/30" : ""}`}
                          />
                        </td>
                      );
                    })}
                    <td className="border-b border-l border-border px-3 py-2 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeStudent(st.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {students.length > 0 && subjects.length > 0 && (
        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <h3 className="text-base font-semibold text-foreground">Student performance</h3>
            </div>
            <select
              value={activeStudentId}
              onChange={(e) => setChartStudent(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.roll_no} — {s.name}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Marks by subject</p>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="subject" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                  <Legend />
                  <Bar dataKey="Obtained" fill="hsl(217 91% 55%)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Total" fill="hsl(217 91% 85%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Score distribution (%)</p>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} dataKey="Percent" nameKey="subject" outerRadius={90} label={(e: { subject: string; Percent: number }) => `${e.subject}: ${e.Percent}%`}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
