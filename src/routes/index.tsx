import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldPlus, GraduationCap, CalendarClock, Award, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-accent/30">
      <header className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <div className="size-8 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <ShieldPlus className="size-4" />
          </div>
          HCID Training
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost">
            <Link to="/auth">Sign in</Link>
          </Button>
          <Button asChild>
            <Link to="/auth" search={{ mode: "signup" }}>Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 pb-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft mb-6">
            <span className="size-1.5 rounded-full bg-success" /> Built for clinical HCID readiness
          </div>
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-foreground">
            Track your High Consequence Infectious Diseases training.
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Log your progress across PPE, isolation, VHF, respiratory HCID, waste and transfer.
            Book simulation slots and earn tiered competency badges as you go.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth" search={{ mode: "signup" }}>
                Create account <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth">I already have an account</Link>
            </Button>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: GraduationCap,
              title: "Structured curriculum",
              body: "Six core HCID modules covering PPE, isolation, VHF, respiratory pathogens, waste and transfer.",
            },
            {
              icon: CalendarClock,
              title: "Book simulation slots",
              body: "See open sessions across simulation labs and reserve your place in one click.",
            },
            {
              icon: Award,
              title: "Earn competency badges",
              body: "Progress from Bronze through Platinum as you complete and refresh your training.",
            },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border bg-card p-6 shadow-soft">
              <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center mb-4">
                <f.icon className="size-5" />
              </div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
