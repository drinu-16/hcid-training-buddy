import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { computeBadge, type ModuleWithRecord } from "@/lib/badges";
import { BadgeMedal, BadgeTierChip } from "@/components/badge-medal";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { AlertTriangle, CalendarPlus, ExternalLink, FileText, Newspaper, Plus, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

type Profile = {
  full_name: string | null;
  id_number: string | null;
  role_title: string | null;
  contact_number: string | null;
  grade: string | null;
  roster: string | null;
  gown_size: string | null;
  glove_size: string | null;
  long_glove_size: string | null;
  boot_size: string | null;
};

function isProfileComplete(p: Profile | null | undefined) {
  if (!p) return false;
  const base = p.full_name && p.id_number && p.role_title && p.contact_number &&
    p.gown_size && p.glove_size && p.long_glove_size && p.boot_size;
  if (!base) return false;
  if (p.role_title === "Nurse") return Boolean(p.grade && p.roster);
  if (p.role_title === "Doctor") return Boolean(p.grade);
  return true;
}


async function fetchOverview(userId: string) {
  const [modulesRes, recordsRes, bookingsRes] = await Promise.all([
    supabase.from("training_modules").select("*").order("order_index"),
    supabase.from("training_records").select("*").eq("user_id", userId),
    supabase
      .from("bookings")
      .select("id, slot:training_slots(id, starts_at, location, module:training_modules(name))")
      .eq("user_id", userId),
  ]);
  if (modulesRes.error) throw modulesRes.error;
  if (recordsRes.error) throw recordsRes.error;
  if (bookingsRes.error) throw bookingsRes.error;

  const modules: ModuleWithRecord[] = (modulesRes.data ?? []).map((m) => {
    const rec = recordsRes.data?.find((r) => r.module_id === m.id);
    return {
      id: m.id,
      code: m.code,
      name: m.name,
      description: m.description,
      status: rec?.status ?? "not_started",
      completed_at: rec?.completed_at ?? null,
    };
  });
  return { modules, bookings: bookingsRes.data ?? [] };
}

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data, isLoading } = useQuery({
    queryKey: ["overview", user.id],
    queryFn: () => fetchOverview(user.id),
  });
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, id_number, role_title, contact_number, grade, roster, gown_size, glove_size, long_glove_size, boot_size")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });

  if (isLoading || profileLoading || !data) {
    return <div className="text-muted-foreground">Loading your dashboard…</div>;
  }

  if (!isProfileComplete(profile)) {
    return <Navigate to="/profile" />;
  }

  const { modules, bookings } = data;
  const completed = modules.filter((m) => m.status === "completed").length;
  const inProgress = modules.filter((m) => m.status === "in_progress").length;
  const pct = modules.length ? Math.round((completed / modules.length) * 100) : 0;
  const badge = computeBadge(modules);

  const upcoming = bookings
    .filter((b) => b.slot && new Date(b.slot.starts_at) > new Date())
    .sort((a, b) => new Date(a.slot!.starts_at).getTime() - new Date(b.slot!.starts_at).getTime());

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {profile!.full_name}</h1>
      </div>

      <ProfileCard profile={profile!} />


      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border bg-card p-6 shadow-soft md:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Overall progress</p>
              <p className="mt-1 text-3xl font-semibold">{pct}%</p>
              <p className="text-sm text-muted-foreground">
                {completed} of {modules.length} modules completed
                {inProgress > 0 && <> · {inProgress} in progress</>}
              </p>
            </div>
            <BadgeTierChip tier={badge.tier} label={badge.label} />
          </div>
          <Progress value={pct} className="mt-6" />
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to="/training">Continue training</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/bookings">
                <CalendarPlus className="size-4" /> Book a session
              </Link>
            </Button>
          </div>
        </div>

        <a
          href="#"
          target="_blank"
          rel="noreferrer"
          className="rounded-2xl border bg-card p-6 shadow-soft flex flex-col items-center text-center hover:bg-muted/40 transition-colors"
        >
          <div className="rounded-full bg-primary/10 p-4">
            <FileText className="size-8 text-primary" />
          </div>
          <p className="mt-4 font-semibold">HCID Springboard</p>
          <p className="mt-1 text-xs text-muted-foreground">Open PDF</p>
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NewsSection userId={user.id} />
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-soft">
          <h2 className="font-semibold mb-4">Upcoming sessions</h2>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No booked sessions.{" "}
              <Link to="/bookings" className="text-foreground underline-offset-4 hover:underline">Book one</Link>.
            </p>
          ) : (
            <ul className="space-y-3">
              {upcoming.slice(0, 4).map((b) => (
                <li key={b.id} className="rounded-lg border p-3">
                  <p className="text-sm font-medium">{b.slot!.module?.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(b.slot!.starts_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  <p className="text-xs text-muted-foreground">{b.slot!.location}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <OutbreaksSection userId={user.id} />
    </div>
  );
}

function ProfileCard({ profile }: { profile: Profile }) {
  const items: Array<{ label: string; value: string | null }> = [
    { label: "Gown", value: profile.gown_size },
    { label: "Boot (EU)", value: profile.boot_size },
    { label: "Standard Glove", value: profile.glove_size },
    { label: "Long Glove", value: profile.long_glove_size },
  ];

  return (
    <div className="rounded-xl border bg-card p-3 shadow-soft">
      <div className="mb-2">
        <p className="text-base font-medium">PPE Sizes</p>
        <p className="text-xs text-muted-foreground">Edit sizes from the Profile tab.</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-4">
        {items.map((it) => (
          <div key={it.label}>
            <dt className="text-xs text-muted-foreground">{it.label}</dt>
            <dd className="text-sm font-medium">{it.value || "—"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type NewsItem = {
  id: string;
  title: string;
  body: string;
  source_url: string | null;
  category: string | null;
  created_at: string;
  author_id: string | null;
};

function NewsSection({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });

  const { data: news, isLoading } = useQuery({
    queryKey: ["news"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, body, source_url, category, created_at, author_id")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as NewsItem[];
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("news").insert({
        title: title.trim(),
        body: body.trim(),
        category: category.trim() || null,
        source_url: sourceUrl.trim() || null,
        author_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("News published");
      setOpen(false);
      setTitle(""); setBody(""); setCategory(""); setSourceUrl("");
      qc.invalidateQueries({ queryKey: ["news"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("news").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Article removed");
      qc.invalidateQueries({ queryKey: ["news"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-soft">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Newspaper className="size-5 text-primary" />
          <h2 className="font-semibold">Relevant Emerging Infections Notices</h2>
        </div>
        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="size-4" /> New article</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Publish news article</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="n-title">Title</Label>
                  <Input id="n-title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="n-cat">Category (optional)</Label>
                  <Input id="n-cat" placeholder="Outbreak, Update, Announcement…" value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="n-body">Body</Label>
                  <Textarea id="n-body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="n-url">Source URL (optional)</Label>
                  <Input id="n-url" type="url" placeholder="https://…" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  disabled={!title.trim() || !body.trim() || createMut.isPending}
                  onClick={() => createMut.mutate()}
                >
                  {createMut.isPending ? "Publishing…" : "Publish"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading news…</p>
      ) : !news || news.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No news yet.{isAdmin ? " Publish the first article." : " Check back soon for updates."}
        </p>
      ) : (
        <ul className="space-y-4">
          {news.map((n) => (
            <li key={n.id} className="rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {n.category && (
                      <span className="text-[10px] uppercase tracking-wide font-medium rounded-full bg-primary/10 text-primary px-2 py-0.5">
                        {n.category}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {new Date(n.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </span>
                  </div>
                  <p className="mt-1 font-medium">{n.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{n.body}</p>
                  {n.source_url && (
                    <a
                      href={n.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="size-3" /> Read source
                    </a>
                  )}
                </div>
                {isAdmin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Delete this article?")) deleteMut.mutate(n.id);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


type OutbreakItem = {
  id: string;
  title: string;
  location: string | null;
  description: string;
  date_reported: string;
  source_url: string | null;
  created_by: string | null;
};

function OutbreaksSection({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [dateReported, setDateReported] = useState(() => new Date().toISOString().split("T")[0]);

  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });

  const { data: outbreaks, isLoading } = useQuery({
    queryKey: ["outbreaks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outbreaks")
        .select("id, title, location, description, date_reported, source_url, created_by")
        .order("date_reported", { ascending: false });
      if (error) throw error;
      return data as OutbreakItem[];
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("outbreaks").insert({
        title: title.trim(),
        location: location.trim() || null,
        description: description.trim(),
        date_reported: dateReported,
        source_url: sourceUrl.trim() || null,
        created_by: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Outbreak notice published");
      setOpen(false);
      setTitle("");
      setLocation("");
      setDescription("");
      setSourceUrl("");
      setDateReported(new Date().toISOString().split("T")[0]);
      qc.invalidateQueries({ queryKey: ["outbreaks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("outbreaks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Outbreak notice removed");
      qc.invalidateQueries({ queryKey: ["outbreaks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-soft">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-5 text-primary" />
          <h2 className="font-semibold">Current Outbreaks</h2>
        </div>
        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="size-4" /> Add outbreak</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Publish outbreak notice</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="o-title">Title</Label>
                  <Input id="o-title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="o-location">Location</Label>
                  <Input id="o-location" placeholder="e.g. West Africa" value={location} onChange={(e) => setLocation(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="o-date">Date reported</Label>
                  <Input id="o-date" type="date" value={dateReported} onChange={(e) => setDateReported(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="o-desc">Description</Label>
                  <Textarea id="o-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="o-url">Source URL (optional)</Label>
                  <Input id="o-url" type="url" placeholder="https://…" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  disabled={!title.trim() || !description.trim() || createMut.isPending}
                  onClick={() => createMut.mutate()}
                >
                  {createMut.isPending ? "Publishing…" : "Publish"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading outbreaks…</p>
      ) : !outbreaks || outbreaks.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No current outbreaks reported.{isAdmin ? " Add the first notice." : " Check back soon for updates."}
        </p>
      ) : (
        <ul className="space-y-4">
          {outbreaks.map((o) => (
            <li key={o.id} className="rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {o.location && (
                      <span className="text-[10px] uppercase tracking-wide font-medium rounded-full bg-primary/10 text-primary px-2 py-0.5">
                        {o.location}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {new Date(o.date_reported).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </span>
                  </div>
                  <p className="mt-1 font-medium">{o.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{o.description}</p>
                  {o.source_url && (
                    <a
                      href={o.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="size-3" /> Read source
                    </a>
                  )}
                </div>
                {isAdmin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Delete this outbreak notice?")) deleteMut.mutate(o.id);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
