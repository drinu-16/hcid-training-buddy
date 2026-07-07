import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  FileText,
  Film,
  Image as ImageIcon,
  Link as LinkIcon,
  File,
  Trash2,
  Upload,
  ExternalLink,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type ResourceType = Database["public"]["Enums"]["resource_type"];
type Resource = Database["public"]["Tables"]["training_resources"]["Row"] & {
  module?: { name: string } | null;
};

export const Route = createFileRoute("/_authenticated/resources")({
  component: ResourcesPage,
});

const TYPE_META: Record<ResourceType, { label: string; icon: typeof FileText; accent: string }> = {
  video: { label: "Video", icon: Film, accent: "bg-primary/10 text-primary" },
  document: { label: "Document", icon: FileText, accent: "bg-secondary/60 text-secondary-foreground" },
  pdf: { label: "PDF", icon: File, accent: "bg-destructive/10 text-destructive" },
  image: { label: "Image", icon: ImageIcon, accent: "bg-success/10 text-success" },
  link: { label: "Link", icon: LinkIcon, accent: "bg-muted text-muted-foreground" },
};

function inferType(file: File): ResourceType {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  if (file.type === "application/pdf") return "pdf";
  return "document";
}

function ResourcesPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<ResourceType | "all">("all");
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["resources"],
    queryFn: async () => {
      const [r, m] = await Promise.all([
        supabase
          .from("training_resources")
          .select("*, module:training_modules(name)")
          .order("created_at", { ascending: false }),
        supabase.from("training_modules").select("id, name").order("order_index"),
      ]);
      if (r.error) throw r.error;
      if (m.error) throw m.error;
      return { resources: r.data as Resource[], modules: m.data ?? [] };
    },
  });

  const del = useMutation({
    mutationFn: async (res: Resource) => {
      if (res.storage_path) {
        await supabase.storage.from("training-resources").remove([res.storage_path]);
      }
      const { error } = await supabase.from("training_resources").delete().eq("id", res.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Resource removed.");
      qc.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Delete failed"),
  });

  const openResource = async (res: Resource) => {
    if (res.storage_path) {
      const { data: signed, error } = await supabase.storage
        .from("training-resources")
        .createSignedUrl(res.storage_path, 60 * 10);
      if (error || !signed) {
        toast.error("Could not open file.");
        return;
      }
      window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const resources = data?.resources ?? [];
  const filtered = filter === "all" ? resources : resources.filter((r) => r.resource_type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Training resources</h1>
          <p className="text-sm text-muted-foreground">
            Shared videos, documents, PDFs and images to support your HCID training.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Upload className="size-4" /> Add resource
            </Button>
          </DialogTrigger>
          <AddResourceDialog
            userId={user.id}
            modules={data?.modules ?? []}
            onDone={() => {
              setOpen(false);
              qc.invalidateQueries({ queryKey: ["resources"] });
            }}
          />
        </Dialog>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "video", "document", "pdf", "image", "link"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              filter === t
                ? "bg-foreground text-background border-foreground"
                : "bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "all" ? "All" : TYPE_META[t].label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-muted-foreground">Loading resources…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-12 text-center">
          <p className="text-sm text-muted-foreground">
            No resources yet. Be the first to add one for your colleagues.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((res) => {
            const meta = TYPE_META[res.resource_type];
            const Icon = meta.icon;
            const mine = res.uploaded_by === user.id;
            return (
              <div
                key={res.id}
                className="rounded-2xl border bg-card p-5 shadow-soft flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`size-10 rounded-xl grid place-items-center ${meta.accent}`}>
                    <Icon className="size-5" />
                  </div>
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {meta.label}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold leading-snug">{res.title}</h3>
                  {res.description && (
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-3">{res.description}</p>
                  )}
                  {res.module?.name && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Module: <span className="text-foreground">{res.module.name}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button size="sm" variant="secondary" onClick={() => openResource(res)}>
                    <ExternalLink className="size-4" /> Open
                  </Button>
                  {mine && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (confirm("Remove this resource?")) del.mutate(res);
                      }}
                      disabled={del.isPending}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddResourceDialog({
  userId,
  modules,
  onDone,
}: {
  userId: string;
  modules: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"file" | "link">("file");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [moduleId, setModuleId] = useState<string>("none");
  const [type, setType] = useState<ResourceType>("document");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setSaving(true);
    try {
      let storagePath: string | null = null;
      let finalUrl = url.trim();
      let finalType = type;

      if (mode === "file") {
        if (!file) {
          toast.error("Choose a file to upload.");
          setSaving(false);
          return;
        }
        finalType = inferType(file);
        const ext = file.name.split(".").pop() ?? "bin";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("training-resources")
          .upload(path, file, { contentType: file.type || undefined });
        if (upErr) throw upErr;
        storagePath = path;
        finalUrl = path;
      } else {
        if (!finalUrl) {
          toast.error("Enter a URL.");
          setSaving(false);
          return;
        }
        finalType = type === "document" ? "link" : type;
      }

      const { error } = await supabase.from("training_resources").insert({
        uploaded_by: userId,
        title: title.trim(),
        description: description.trim() || null,
        module_id: moduleId === "none" ? null : moduleId,
        resource_type: finalType,
        url: finalUrl,
        storage_path: storagePath,
      });
      if (error) throw error;
      toast.success("Resource added.");
      setTitle("");
      setDescription("");
      setUrl("");
      setFile(null);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save resource");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Add a training resource</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="inline-flex rounded-lg border p-1 bg-muted">
          {(["file", "link"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                mode === m ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              {m === "file" ? "Upload file" : "External link"}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Related module</label>
            <Select value={moduleId} onValueChange={setModuleId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {modules.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {mode === "link" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <Select value={type} onValueChange={(v) => setType(v as ResourceType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="link">Link</SelectItem>
                  <SelectItem value="video">Video</SelectItem>
                  <SelectItem value="document">Document</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                  <SelectItem value="image">Image</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {mode === "file" ? (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">File</label>
            <Input
              type="file"
              accept="video/*,image/*,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-[11px] text-muted-foreground">
              Videos, images, PDFs and common documents. Max ~50 MB.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">URL</label>
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
            />
          </div>
        )}
      </div>
      <DialogFooter>
        <Button onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Add resource"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
