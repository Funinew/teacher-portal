import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Teacher Portal" },
      { name: "description", content: "Sign in to the Teacher Management Portal." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { session, signIn, signUp, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/dashboard" });
  }, [session, loading, navigate]);

  const [signinId, setSigninId] = useState("TCH001");
  const [signinPw, setSigninPw] = useState("teacher123");

  const [signupId, setSignupId] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupPw, setSignupPw] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await signIn(signinId, signinPw);
    setBusy(false);
    if (error) toast.error(error);
    else {
      toast.success("Welcome back!");
      navigate({ to: "/dashboard" });
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signupId.length < 3 || signupPw.length < 6) {
      toast.error("Teacher ID min 3 chars, password min 6 chars");
      return;
    }
    setBusy(true);
    const { error } = await signUp(signupId, signupPw, signupName);
    setBusy(false);
    if (error) toast.error(error);
    else {
      toast.success("Account created — signing in...");
      const { error: e2 } = await signIn(signupId, signupPw);
      if (!e2) navigate({ to: "/dashboard" });
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-12"
      style={{ background: "var(--gradient-subtle)" }}
    >
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-primary-foreground"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}
          >
            <GraduationCap className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Teacher Portal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your syllabus and student marks
          </p>
        </div>

        <Card className="p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <Tabs defaultValue="signin">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="tid">Teacher ID</Label>
                  <Input id="tid" value={signinId} onChange={(e) => setSigninId(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pw">Password</Label>
                  <Input id="pw" type="password" value={signinPw} onChange={(e) => setSigninPw(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign in
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Demo: <strong>TCH001</strong> / <strong>teacher123</strong>
                </p>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="sname">Full name</Label>
                  <Input id="sname" value={signupName} onChange={(e) => setSignupName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sid">Teacher ID</Label>
                  <Input id="sid" value={signupId} onChange={(e) => setSignupId(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="spw">Password</Label>
                  <Input id="spw" type="password" value={signupPw} onChange={(e) => setSignupPw(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create account
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
