import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MapPin, Users, Calendar } from "lucide-react";

export const Route = createFileRoute("/_authenticated/bookings")({
  component: BookingsPage,
});

interface SlotWithCounts {
  id: string;
  starts_at: string;
  duration_minutes: number;
  location: string;
  capacity: number;
  module: { id: string; name: string; code: string } | null;
  bookings_count: number;
  booked_by_me: boolean;
  booking_id: string | null;
}

async function fetchSlots(userId: string): Promise<SlotWithCounts[]> {
  const { data: slots, error: sErr } = await supabase
    .from("training_slots")
    .select("id, starts_at, duration_minutes, location, capacity, module:training_modules(id, name, code)")
    .order("starts_at");
  if (sErr) throw sErr;

  const { data: bookings, error: bErr } = await supabase.from("bookings").select("id, slot_id, user_id");
  if (bErr) throw bErr;

  return (slots ?? []).map((s) => {
    const forSlot = bookings?.filter((b) => b.slot_id === s.id) ?? [];
    const mine = forSlot.find((b) => b.user_id === userId);
    return {
      ...s,
      bookings_count: forSlot.length,
      booked_by_me: !!mine,
      booking_id: mine?.id ?? null,
    };
  });
}

function BookingsPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const { data: slots, isLoading } = useQuery({
    queryKey: ["slots", user.id],
    queryFn: () => fetchSlots(user.id),
  });

  const book = useMutation({
    mutationFn: async (slot_id: string) => {
      const { error } = await supabase.from("bookings").insert({ user_id: user.id, slot_id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Slot booked.");
      qc.invalidateQueries({ queryKey: ["slots", user.id] });
      qc.invalidateQueries({ queryKey: ["overview", user.id] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Booking failed"),
  });

  const cancel = useMutation({
    mutationFn: async (booking_id: string) => {
      const { error } = await supabase.from("bookings").delete().eq("id", booking_id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Booking cancelled.");
      qc.invalidateQueries({ queryKey: ["slots", user.id] });
      qc.invalidateQueries({ queryKey: ["overview", user.id] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Cancel failed"),
  });

  if (isLoading || !slots) return <div className="text-muted-foreground">Loading available sessions…</div>;

  const upcoming = slots.filter((s) => new Date(s.starts_at) > new Date());
  const mine = upcoming.filter((s) => s.booked_by_me);
  const available = upcoming.filter((s) => !s.booked_by_me);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Book a training slot</h1>
        <p className="text-sm text-muted-foreground">Reserve your place in an upcoming HCID simulation session.</p>
      </div>

      <section>
        <h2 className="font-semibold mb-3">Your bookings</h2>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">You haven’t booked any sessions yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {mine.map((s) => (
              <SlotCard key={s.id} slot={s} onCancel={() => s.booking_id && cancel.mutate(s.booking_id)} busy={cancel.isPending} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-3">Available slots</h2>
        {available.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open sessions right now — check back soon.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {available.map((s) => (
              <SlotCard key={s.id} slot={s} onBook={() => book.mutate(s.id)} busy={book.isPending} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SlotCard({
  slot,
  onBook,
  onCancel,
  busy,
}: {
  slot: SlotWithCounts;
  onBook?: () => void;
  onCancel?: () => void;
  busy?: boolean;
}) {
  const isFull = slot.bookings_count >= slot.capacity && !slot.booked_by_me;
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{slot.module?.name ?? "Training"}</p>
          <p className="text-xs font-mono text-muted-foreground">{slot.module?.code}</p>
        </div>
        {slot.booked_by_me && (
          <span className="text-xs font-medium rounded-full bg-success/15 text-success px-2 py-1">Booked</span>
        )}
      </div>
      <div className="text-sm text-muted-foreground space-y-1.5">
        <div className="flex items-center gap-2">
          <Calendar className="size-4" />
          {new Date(slot.starts_at).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}
          <span className="text-xs">· {slot.duration_minutes} min</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="size-4" />
          {slot.location}
        </div>
        <div className="flex items-center gap-2">
          <Users className="size-4" />
          {slot.bookings_count} / {slot.capacity} booked
        </div>
      </div>
      <div className="pt-1">
        {slot.booked_by_me ? (
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Cancel booking
          </Button>
        ) : (
          <Button size="sm" onClick={onBook} disabled={busy || isFull}>
            {isFull ? "Full" : "Book slot"}
          </Button>
        )}
      </div>
    </div>
  );
}
