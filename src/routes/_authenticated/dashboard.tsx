import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { computeBadge, BADGE_TIERS, type ModuleWithRecord } from "@/lib/badges";
import { BadgeMedal, BadgeTierChip } from "@/components/badge-medal";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, Clock, CalendarPlus, Pencil } from "lucide-react";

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
        <h1 className="text-2xl font-semibold tracking-tight">Your training</h1>
        <p className="text-sm text-muted-foreground">HCID competency at a glance.</p>
      </div>

      <ProfileCard profile={profile!} email={user.email ?? ""} />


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

        <div className="rounded-2xl border bg-card p-6 shadow-soft flex flex-col items-center text-center">
          <BadgeMedal badge={badge} size="lg" />
          <p className="mt-4 font-semibold">{badge.label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{badge.description}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border bg-card p-6 shadow-soft">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Modules</h2>
            <Link to="/training" className="text-xs text-muted-foreground hover:text-foreground">View all →</Link>
          </div>
          <ul className="divide-y">
            {modules.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                {m.status === "completed" ? (
                  <CheckCircle2 className="size-5 text-success" />
                ) : m.status === "in_progress" ? (
                  <Clock className="size-5 text-warning" />
                ) : (
                  <Circle className="size-5 text-muted-foreground" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium">{m.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.status === "completed" && m.completed_at
                      ? `Completed ${new Date(m.completed_at).toLocaleDateString()}`
                      : m.status === "in_progress"
                        ? "In progress"
                        : "Not started"}
                  </p>
                </div>
                <span className="text-xs font-mono text-muted-foreground">{m.code}</span>
              </li>
            ))}
          </ul>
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

      <div className="rounded-2xl border bg-card p-6 shadow-soft">
        <h2 className="font-semibold">Badge tiers</h2>
        <p className="text-sm text-muted-foreground">How to progress your HCID competency badge.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BADGE_TIERS.map((t) => (
            <div key={t.tier} className="rounded-xl border p-4 flex items-center gap-3">
              <BadgeMedal badge={{ tier: t.tier, label: t.label, description: t.requirement }} size="sm" />
              <div>
                <p className="text-sm font-medium">{t.label}</p>
                <p className="text-xs text-muted-foreground">{t.requirement}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileCard({ profile, email }: { profile: Profile; email: string }) {
  const items: Array<{ label: string; value: string | null }> = [
    { label: "Full name", value: profile.full_name },
    { label: "ID number", value: profile.id_number },
    { label: "Email", value: email },
    { label: "Contact", value: profile.contact_number },
    { label: "Role", value: profile.role_title },
    { label: "Grade", value: profile.grade },
    ...(profile.role_title === "Nurse" ? [{ label: "Roster", value: profile.roster }] : []),
    { label: "Gown", value: profile.gown_size },
    { label: "Boot (EU)", value: profile.boot_size },
    { label: "Glove", value: profile.glove_size },
    { label: "Long glove", value: profile.long_glove_size },
  ];

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-soft">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="font-semibold">Your profile</h2>
          <p className="text-xs text-muted-foreground">Edit anytime from the Profile tab.</p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/profile">
            <Pencil className="size-4" /> Edit
          </Link>
        </Button>
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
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
