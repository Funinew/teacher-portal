import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/dashboard/syllabus")({
  component: SyllabusPage,
});

type Topic = { id: string; subject: string; topic: string };

function SyllabusPage() {
  const { user } = useAuth();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [adding, setAdding] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("topics")
      .select("id, subject, topic")
      .order("subject")
      .order("created_at");
    if (error) toast.error(error.message);
    else setTopics(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const addTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!subject.trim() || !topic.trim()) {
      toast.error("Subject and topic are required");
      return;
    }
    setAdding(true);
    const { error } = await supabase.from("topics").insert({
      teacher_id: user.id,
      subject: subject.trim(),
      topic: topic.trim(),
    });
    setAdding(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Topic added");
      setTopic("");
      load();
    }
  };

  const deleteTopic = async (id: string) => {
    const { error } = await supabase.from("topics").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Topic removed");
      setTopics((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const grouped = topics.reduce<Record<string, Topic[]>>((acc, t) => {
    (acc[t.subject] ||= []).push(t);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Syllabus</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organize topics covered under each subject.
        </p>
      </div>

      <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <form onSubmit={addTopic} className="grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input id="subject" placeholder="e.g. Mathematics" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="topic">Topic</Label>
            <Input id="topic" placeholder="e.g. Linear algebra" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          <Button type="submit" disabled={adding}>
            {adding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Add topic
          </Button>
        </form>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="mt-4 font-medium text-foreground">No topics yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add your first topic above to get started.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([subj, list]) => (
            <Card key={subj} className="overflow-hidden" style={{ boxShadow: "var(--shadow-card)" }}>
              <div className="flex items-center gap-3 border-b border-border bg-secondary/40 px-6 py-3">
                <BookOpen className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-foreground">{subj}</h3>
                <span className="ml-auto text-xs font-medium text-muted-foreground">
                  {list.length} {list.length === 1 ? "topic" : "topics"}
                </span>
              </div>
              <ul className="divide-y divide-border">
                {list.map((t) => (
                  <li key={t.id} className="flex items-center justify-between px-6 py-3 hover:bg-muted/40">
                    <span className="text-sm text-foreground">{t.topic}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteTopic(t.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
