import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, CalendarCheck, Save, Download, Users } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

export const Route = createFileRoute("/dashboard/attendance")({
  component: AttendancePage,
});

type Student = { id: string; roll_no: string; name: string };
type Status = "present" | "absent" | "late";

const STATUS_COLORS: Record<Status, string> = {
  present: "hsl(150 60% 45%)",
  absent: "hsl(0 75% 55%)",
  late: "hsl(38 92% 55%)",
};

function AttendancePage() {
  const { user } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<Student[]>([]);
  const [today, setToday] = useState<Record<string, Status>>({});
  const [allRecords, setAllRecords] = useState<{ student_id: string; date: string; status: Status }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: studs }, { data: recs }] = await Promise.all([
      supabase.from("students").select("id, roll_no, name").order("roll_no"),
      supabase.from("attendance").select("student_id, date, status"),
    ]);
    setStudents(studs ?? []);
    setAllRecords((recs as { student_id: string; date: string; status: Status }[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  useEffect(() => {
    const map: Record<string, Status> = {};
    allRecords.filter((r) => r.date === date).forEach((r) => { map[r.student_id] = r.status; });
    setToday(map);
  }, [date, allRecords]);

  const setStatus = (sid: string, status: Status) => {
    setToday((prev) => ({ ...prev, [sid]: status }));
  };

  const markAll = (status: Status) => {
    const map: Record<string, Status> = {};
    students.forEach((s) => { map[s.id] = status; });
    setToday(map);
  };

  const save = async () => {
    if (!user) return;
    const rows = students
      .filter((s) => today[s.id])
      .map((s) => ({ teacher_id: user.id, student_id: s.id, date, status: today[s.id] }));
    if (rows.length === 0) { toast.info("Mark students first"); return; }
    setSaving(true);
    const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "student_id,date" });
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success(`Saved attendance for ${rows.length} student${rows.length === 1 ? "" : "s"}`); load(); }
  };

  const summary = useMemo(() => {
    return students.map((s) => {
      const recs = allRecords.filter((r) => r.student_id === s.id);
      const total = recs.length;
      const present = recs.filter((r) => r.status === "present").length;
      const absent = recs.filter((r) => r.status === "absent").length;
      const late = recs.filter((r) => r.status === "late").length;
      const pct = total ? Math.round((present / total) * 100) : 0;
      return { ...s, total, present, absent, late, pct };
    });
  }, [students, allRecords]);

  const overall = useMemo(() => {
    const t = allRecords.length;
    const p = allRecords.filter((r) => r.status === "present").length;
    const a = allRecords.filter((r) => r.status === "absent").length;
    const l = allRecords.filter((r) => r.status === "late").length;
    return [
      { name: "Present", value: p },
      { name: "Absent", value: a },
      { name: "Late", value: l },
    ].filter(() => t > 0);
  }, [allRecords]);

  const exportCsv = () => {
    if (summary.length === 0) { toast.error("Nothing to export"); return; }
    const header = ["Roll No", "Name", "Total Days", "Present", "Absent", "Late", "Attendance %"];
    const rows = summary.map((s) => [s.roll_no, s.name, s.total, s.present, s.absent, s.late, s.pct]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">Mark daily attendance and review trends.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save attendance
          </Button>
        </div>
      </div>

      <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />
          </div>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => markAll("present")}>All present</Button>
            <Button variant="secondary" size="sm" onClick={() => markAll("absent")}>All absent</Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : students.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users className="h-6 w-6" />
          </div>
          <p className="mt-4 font-medium text-foreground">Add students from the Sessional tab first</p>
        </Card>
      ) : (
        <Card className="overflow-hidden" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  <th className="border-b border-border px-4 py-3 text-left font-semibold">Roll</th>
                  <th className="border-b border-border px-4 py-3 text-left font-semibold">Student</th>
                  <th className="border-b border-border px-4 py-3 text-left font-semibold">Status</th>
                  <th className="border-b border-border px-4 py-3 text-right font-semibold">Overall</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s, i) => {
                  const status = today[s.id];
                  return (
                    <tr key={s.id} className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                      <td className="border-b border-border px-4 py-2 font-medium">{s.roll_no}</td>
                      <td className="border-b border-border px-4 py-2">{s.name}</td>
                      <td className="border-b border-border px-4 py-2">
                        <div className="flex gap-1.5">
                          {(["present", "absent", "late"] as Status[]).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setStatus(s.id, opt)}
                              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                                status === opt
                                  ? "text-white"
                                  : "bg-secondary text-muted-foreground hover:bg-secondary/70"
                              }`}
                              style={status === opt ? { background: STATUS_COLORS[opt] } : {}}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="border-b border-border px-4 py-2 text-right">
                        <span className="font-semibold text-foreground">{s.pct}%</span>
                        <span className="ml-2 text-xs text-muted-foreground">({s.present}/{s.total})</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {summary.length > 0 && allRecords.length > 0 && (
        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="mb-4 flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-primary" />
            <h3 className="text-base font-semibold text-foreground">Attendance analytics</h3>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Class overall</p>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={overall} dataKey="value" nameKey="name" outerRadius={90} label={(e: { name: string; value: number }) => `${e.name}: ${e.value}`}>
                    {overall.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name.toLowerCase() as Status]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="h-72">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Per-student attendance %</p>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.map((s) => ({ name: s.roll_no, Percent: s.pct }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--card-foreground)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} />
                  <Bar dataKey="Percent" fill="hsl(217 91% 55%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}