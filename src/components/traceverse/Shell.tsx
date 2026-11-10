import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Library, Plus, Search, Sparkles, User, Users } from "lucide-react";
import { useState, type ReactNode } from "react";

import { CreateMenu } from "@/components/traceverse/CreateMenu";
import { LogoMark } from "@/components/traceverse/LogoMark";
import { NotificationsBell } from "@/components/traceverse/Notifications";
import { ThemeToggle } from "@/components/traceverse/ThemeToggle";
import { TraceAIPanel } from "@/components/traceverse/TraceAI";
import { TraceAvatar } from "@/components/traceverse/Avatar";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/", label: "Home", icon: Home },
  { to: "/library", label: "Library", icon: Library },
  { to: "/community", label: "Community", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
] as const;

function isActive(pathname: string, to: string) {
  return to === "/" ? pathname === "/" : pathname.startsWith(to);
}

/** Brand block: illuminated logo, gradient wordmark and tagline. */
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="TraceVerse home">
      <LogoMark className="size-10 rounded-2xl shadow-[0_0_22px_-4px_var(--glow)] ring-1 ring-primary/50" />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display text-[1.35rem] font-bold tracking-tight">
          Trace<span className="trace-text">Verse</span>
        </span>
        {compact ? null : (
          <span className="mt-1 truncate text-[10.5px] tracking-wide text-muted-foreground">
            Read <span aria-hidden>•</span> Explore <span aria-hidden>•</span> Belong
          </span>
        )}
      </span>
    </Link>
  );
}

function HeaderAvatar() {
  const { user, loading, name, avatarUrl } = useMe();
  if (loading) return <span className="size-11 animate-pulse rounded-full bg-secondary/60" aria-hidden />;
  if (!user) {
    return (
      <Link
        to="/auth"
        className="inline-flex h-11 items-center rounded-full trace-gradient px-4 text-sm font-semibold text-primary-foreground shadow-glow transition-transform active:scale-95"
      >
        Sign in
      </Link>
    );
  }
  return (
    <Link
      to="/profile"
      aria-label="Your profile"
      className="grid size-11 place-items-center rounded-full ring-2 ring-primary/60 transition-transform active:scale-95"
    >
      <TraceAvatar name={name ?? "You"} url={avatarUrl} className="size-10" />
    </Link>
  );
}

/**
 * Mobile-first shell: sticky header + floating bottom navigation on phones,
 * left sidebar (navigation + Trace AI) from the `lg` breakpoint up.
 */
export function Shell({
  children,
  title,
  showSearch = true,
}: {
  children: ReactNode;
  title?: string;
  showSearch?: boolean;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[88rem]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-border px-4 py-6 lg:flex">
        <div className="px-2">
          <Brand />
        </div>

        <nav aria-label="Primary" className="flex flex-col gap-1">
          {tabs.map((t) => {
            const active = isActive(pathname, t.to);
            return (
              <Link
                key={t.to}
                to={t.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/15 text-foreground shadow-[inset_0_0_0_1px_rgb(139_25_255/0.4)]"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                )}
              >
                <t.icon className={cn("size-5", active && "text-primary")} />
                {t.label}
              </Link>
            );
          })}
        </nav>

        <Button className="rounded-2xl glow-hover" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" /> Create
        </Button>

        <div className="mt-auto rounded-3xl border border-border bg-surface p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" /> Trace AI
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Summaries, explanations and recommendations while you read.
          </p>
          <TraceAIPanel
            context="your reading profile"
            suggestions={[
              "Something emotional but not too long",
              "Mystery with a strong female lead",
              "African novels about identity",
            ]}
            trigger={
              <Button variant="secondary" className="mt-3 w-full rounded-2xl">
                Ask Trace AI
              </Button>
            }
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 lg:px-8">
            <div className="min-w-0 lg:hidden">
              {title ? (
                <div className="flex items-center gap-2.5">
                  <Link to="/" aria-label="TraceVerse home">
                    <LogoMark className="size-10 rounded-2xl ring-1 ring-primary/50" />
                  </Link>
                  <span className="truncate font-display text-lg font-semibold tracking-tight">{title}</span>
                </div>
              ) : (
                <Brand />
              )}
            </div>
            {title ? (
              <span className="hidden font-display text-lg font-semibold lg:block">{title}</span>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden sm:block">
                <ThemeToggle className="size-11 rounded-full border border-border" />
              </span>
              {showSearch ? (
                <>
                  <Link
                    to="/search"
                    aria-label="Search TraceVerse"
                    className="grid size-11 place-items-center rounded-full border border-border bg-secondary/50 text-foreground transition-all active:scale-95 hover:border-primary/50 lg:hidden"
                  >
                    <Search className="size-[1.15rem]" />
                  </Link>
                  <Link
                    to="/search"
                    className="hidden h-11 w-72 items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground lg:flex"
                  >
                    <Search className="size-4" /> Search books, authors, communities
                  </Link>
                </>
              ) : null}
              <NotificationsBell />
              <HeaderAvatar />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 pb-[calc(env(safe-area-inset-bottom)+7.5rem)] lg:px-4 lg:pb-16">
          {children}
        </main>

        {/* Floating mobile navigation */}
        <nav
          aria-label="Primary"
          className="pointer-events-none fixed inset-x-0 z-40 lg:hidden"
          style={{ bottom: "calc(env(safe-area-inset-bottom) + 0.75rem)" }}
        >
          <div className="pointer-events-auto mx-auto grid w-[calc(100%-1.5rem)] max-w-md grid-cols-5 items-center rounded-[1.75rem] border border-primary/40 bg-surface/90 px-1.5 py-1.5 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.9),0_0_30px_-10px_var(--glow)] backdrop-blur-2xl">
            {tabs.slice(0, 2).map((t) => (
              <NavItem key={t.to} {...t} active={isActive(pathname, t.to)} />
            ))}
            <div className="grid place-items-center">
              <button
                type="button"
                aria-label="Create"
                aria-haspopup="dialog"
                onClick={() => setCreateOpen(true)}
                className="-mt-9 grid size-16 place-items-center rounded-full trace-gradient text-primary-foreground shadow-[0_0_34px_2px_var(--glow),0_14px_24px_-10px_rgb(0_0_0/0.8)] ring-[6px] ring-background transition-transform duration-200 active:scale-90"
              >
                <Plus className="size-7" strokeWidth={2.4} />
              </button>
            </div>
            {tabs.slice(2).map((t) => (
              <NavItem key={t.to} {...t} active={isActive(pathname, t.to)} />
            ))}
          </div>
        </nav>
      </div>

      <CreateMenu open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  active,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-medium transition-all duration-200 active:scale-95",
        active
          ? "bg-primary/15 text-foreground shadow-[0_0_22px_-6px_var(--glow)]"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-full trace-gradient" />
      ) : null}
      <Icon className={cn("size-[1.35rem]", active && "text-[#bd35ff]")} />
      {label}
    </Link>
  );
}
