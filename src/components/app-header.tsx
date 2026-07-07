import { Link } from "@tanstack/react-router";
import { ShieldPlus, LayoutDashboard, GraduationCap, CalendarClock, User, LogOut, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/training", label: "Training", icon: GraduationCap },
  { to: "/resources", label: "Resources", icon: BookOpen },
  { to: "/bookings", label: "Bookings", icon: CalendarClock },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppHeader({ email }: { email?: string | null }) {
  return (
    <header className="border-b bg-card/70 backdrop-blur sticky top-0 z-40">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center gap-6">
        <Link to="/dashboard" className="flex items-center gap-2 font-semibold text-foreground">
          <div className="size-8 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <ShieldPlus className="size-4" />
          </div>
          <span className="hidden sm:inline">HCID Training</span>
        </Link>
        <nav className="flex items-center gap-1 flex-1">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center gap-2",
              )}
              activeProps={{ className: "text-foreground bg-accent" }}
            >
              <item.icon className="size-4" />
              <span className="hidden md:inline">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {email && <span className="hidden lg:inline text-xs text-muted-foreground">{email}</span>}
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await supabase.auth.signOut();
              window.location.href = "/auth";
            }}
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline ml-1">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
