import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CheckCircle2, Clock, Circle } from "lucide-react";
import { useState } from "react";
import type { TrainingStatus } from "@/lib/badges";

export const Route = createFileRoute("/_authenticated/training")({
  component: TrainingPage,
});

function TrainingPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["training", user.id],
    queryFn: async () => {
      const [m, r] = await Promise.all([
        supabase.from("training_modules").select("*").order("order_index"),
        supabase.from("training_records").select("*").eq("user_id", user.id),
      ]);
      if (m.error) throw m.error;
      if (r.error) throw r.error;
      return { modules: m.data ?? [], records: r.data ?? [] };
    },
  });

  const upsert = useMutation({
    mutationFn: async (v: { module_id: string; status: TrainingStatus; notes?: string }) => {
      const { error } = await supabase.from("training_records").upsert(
        {
          user_id: user.id,
          module_id: v.module_id,
          status: v.status,
          notes: v.notes,
          completed_at: v.status === "completed" ? new Date().toISOString() : null,
        },
        { onConflict: "user_id,module_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Training record updated.");
      qc.invalidateQueries({ queryKey: ["training", user.id] });
      qc.invalidateQueries({ queryKey: ["overview", user.id] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  if (isLoading || !data) return <div className="text-muted-foreground">Loading modules…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Training modules</h1>
        <p className="text-sm text-muted-foreground">Log your progress across the HCID curriculum.</p>
      </div>

      <div className="grid gap-4">
        {data.modules.map((m) => {
          const rec = data.records.find((r) => r.module_id === m.id);
          return (
            <ModuleCard
              key={m.id}
              module={m}
              status={rec?.status ?? "not_started"}
              notes={rec?.notes ?? ""}
              completedAt={rec?.completed_at ?? null}
              onSave={(status, notes) => upsert.mutate({ module_id: m.id, status, notes })}
              saving={upsert.isPending}
            />
          );
        })}
      </div>
    </div>
  );
}

function ModuleCard({
  module: mod,
  status,
  notes,
  completedAt,
  onSave,
  saving,
}: {
  module: { id: string; code: string; name: string; description: string | null };
  status: TrainingStatus;
  notes: string;
  completedAt: string | null;
  onSave: (status: TrainingStatus, notes: string) => void;
  saving: boolean;
}) {
  const [localStatus, setLocalStatus] = useState<TrainingStatus>(status);
  const [localNotes, setLocalNotes] = useState(notes);

  const StatusIcon = localStatus === "completed" ? CheckCircle2 : localStatus === "in_progress" ? Clock : Circle;
  const iconClass =
    localStatus === "completed" ? "text-success" : localStatus === "in_progress" ? "text-warning" : "text-muted-foreground";

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-soft">
      <div className="flex items-start gap-4">
        <StatusIcon className={`size-6 shrink-0 mt-0.5 ${iconClass}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">{mod.name}</h3>
            <span className="text-xs font-mono text-muted-foreground">{mod.code}</span>
          </div>
          {mod.description && <p className="mt-1 text-sm text-muted-foreground">{mod.description}</p>}
          {completedAt && status === "completed" && (
            <p className="mt-1 text-xs text-success">Completed {new Date(completedAt).toLocaleDateString()}</p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[200px_1fr_auto] md:items-end">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Status</label>
          <Select value={localStatus} onValueChange={(v) => setLocalStatus(v as TrainingStatus)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="not_started">Not started</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Notes</label>
          <Textarea
            value={localNotes}
            onChange={(e) => setLocalNotes(e.target.value)}
            placeholder="Optional — instructor, cohort, reflections…"
            rows={2}
            maxLength={500}
          />
        </div>
        <Button onClick={() => onSave(localStatus, localNotes)} disabled={saving}>
          Save
        </Button>
      </div>
    </div>
  );
}
