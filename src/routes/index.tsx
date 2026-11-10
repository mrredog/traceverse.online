import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Download,
  Heart,
  Library,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  Bookmark,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { TraceAvatar } from "@/components/traceverse/Avatar";
import { BookCover } from "@/components/traceverse/BookCover";
import { EmptyState } from "@/components/traceverse/EmptyState";
import { HeroCarousel } from "@/components/traceverse/HeroCarousel";
import { ReaderScene, SunsetScene } from "@/components/traceverse/HomeArt";
import { JoinButton } from "@/components/traceverse/JoinButton";
import { Shell } from "@/components/traceverse/Shell";
import { HomeSkeleton } from "@/components/traceverse/Skeletons";
import { formatCount } from "@/data/traceverse";
import { catalogueQueryOptions, useCatalogue } from "@/lib/catalogue-query";
import { useMe } from "@/lib/use-me";
import { useMyLibrary } from "@/lib/use-my-library";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TraceVerse — Every Story Has a Home" },
      {
        name: "description",
        content:
          "Read, explore and belong. TraceVerse is a home for readers, writers and communities.",
      },
      { property: "og:title", content: "TraceVerse — Every Story Has a Home" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogueQueryOptions),
  pendingComponent: HomeSkeleton,
  component: HomePage,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const heroShell =
  "relative isolate flex min-h-[21rem] flex-col justify-end overflow-hidden p-5 pb-12 sm:min-h-[23rem] sm:p-8 sm:pb-14";

function HomePage() {
  const { books, authors, communities } = useCatalogue();
  const { reading } = useMyLibrary();
  const { user, name } = useMe();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const trending = [...books].sort((a, b) => b.readers - a.readers).slice(0, 10);
  const fresh = [...books].sort((a, b) => b.year - a.year);
  const newest = fresh[0];
  const current = reading[0];
  const africanCommunity = communities.find((c) => /africa/i.test(c.name));
  const featuredAuthors = authors.slice(0, 4);
  const featuredCommunity =
    africanCommunity ?? [...communities].sort((a, b) => b.members - a.members)[0];
  const otherCommunities = communities.filter((c) => c.id !== featuredCommunity?.id).slice(0, 4);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void navigate({ to: "/search", search: { q: q.trim() } as never });
  };

  const slides = [
    {
      key: "continue",
      node: (
        <div className={`${heroShell} bg-[radial-gradient(120%_90%_at_80%_0%,rgb(139_25_255/0.35),transparent_60%),linear-gradient(160deg,#150a2e,#05030b)]`}>
          <ReaderScene className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-[78%] object-cover opacity-90" />
          <span className="mb-3 w-fit rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-[11px] font-medium tracking-wide text-[#d9b8ff]">
            {user ? "Welcome back" : "Welcome to TraceVerse"}
          </span>
          <h1 className="font-display text-3xl leading-[1.1] font-semibold sm:text-5xl">
            {greeting()}
            {user && name ? `, ${name}` : ""}.
          </h1>
          {current ? (
            <>
              <p className="mt-2 max-w-[17rem] text-sm text-[#cfc3ee] sm:max-w-sm">
                Pick up where you left off and continue your reading journey.
              </p>
              <p className="mt-3 truncate text-xs text-[#cfc3ee]">
                {current.title} · {Math.round((current.progress ?? 0) * 100)}% read
              </p>
              <div className="mt-2 h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full trace-gradient transition-[width] duration-700"
                  style={{ width: `${Math.round((current.progress ?? 0) * 100)}%` }}
                />
              </div>
              <Link
                to="/book/$bookId/read"
                params={{ bookId: current.id }}
                className="mt-4 inline-flex h-12 w-fit items-center gap-2 rounded-full trace-gradient px-6 text-sm font-semibold text-primary-foreground shadow-glow transition-transform active:scale-95"
              >
                <BookOpen className="size-4" /> Continue Reading
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 max-w-[17rem] text-sm text-[#cfc3ee] sm:max-w-sm">
                Every story has a home. Find one to start your reading journey.
              </p>
              <Link
                to={user ? "/search" : "/auth"}
                className="mt-4 inline-flex h-12 w-fit items-center gap-2 rounded-full trace-gradient px-6 text-sm font-semibold text-primary-foreground shadow-glow transition-transform active:scale-95"
              >
                {user ? "Browse books" : "Sign in to start"}
              </Link>
            </>
          )}
        </div>
      ),
    },
    ...(featuredCommunity
      ? [
          {
            key: "african",
            node: (
              <div className={`${heroShell} bg-[#1a0b2e]`}>
                <SunsetScene className="pointer-events-none absolute inset-0 -z-10 size-full object-cover" />
                <span className="mb-3 w-fit rounded-full border border-white/25 bg-black/30 px-3 py-1 text-[11px] font-medium text-[#ffd9b8]">
                  Community
                </span>
                <h2 className="font-display text-3xl leading-[1.1] font-semibold sm:text-5xl">
                  {africanCommunity ? "Discover African Literature" : featuredCommunity.name}
                </h2>
                <p className="mt-2 max-w-sm text-sm text-white/80">
                  {featuredCommunity.description || "Join readers talking about the stories they love."}
                </p>
                <Link
                  to="/community"
                  className="mt-4 inline-flex h-12 w-fit items-center rounded-full bg-white/15 px-6 text-sm font-semibold backdrop-blur transition-transform active:scale-95"
                >
                  Explore the community
                </Link>
              </div>
            ),
          },
        ]
      : []),
    ...(featuredAuthors.length
      ? [
          {
            key: "authors",
            node: (
              <div className={`${heroShell} bg-[linear-gradient(160deg,#1b0d38,#05030b)]`}>
                <h2 className="font-display text-3xl font-semibold sm:text-4xl">Featured Authors</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {featuredAuthors.map((a) => (
                    <Link
                      key={a.id}
                      to="/author/$authorId"
                      params={{ authorId: a.id }}
                      className="flex w-20 flex-col items-center gap-1.5 text-center"
                    >
                      <TraceAvatar name={a.name} hue={a.hue} url={a.avatarUrl} className="size-14 ring-2 ring-primary/50" />
                      <span className="line-clamp-2 text-[11px] leading-tight">{a.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ),
          },
        ]
      : []),
    ...(newest
      ? [
          {
            key: "new",
            node: (
              <div className={`${heroShell} bg-[radial-gradient(100%_90%_at_20%_0%,rgb(85_76_255/0.35),transparent_60%),#0b0618]`}>
                <div className="flex items-end gap-4">
                  <Link to="/book/$bookId" params={{ bookId: newest.id }} className="w-24 shrink-0 sm:w-32">
                    <BookCover title={newest.title} hue={newest.hue} kind={newest.kind} coverUrl={newest.coverUrl} />
                  </Link>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#bd35ff]">New release</span>
                    <h2 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-4xl">{newest.title}</h2>
                    <Link
                      to="/book/$bookId"
                      params={{ bookId: newest.id }}
                      className="mt-3 inline-flex h-11 items-center rounded-full trace-gradient px-5 text-sm font-semibold text-primary-foreground active:scale-95"
                    >
                      View book
                    </Link>
                  </div>
                </div>
              </div>
            ),
          },
        ]
      : []),
  ];

  const quick = [
    { label: "Library", to: "/library", search: undefined, icon: Library },
    { label: "Favorites", to: "/library", search: { shelf: "saved" }, icon: Heart },
    { label: "Downloads", to: "/library", search: { shelf: "downloads" }, icon: Download },
    { label: "Your Shelf", to: "/library", search: { shelf: "reading" }, icon: Bookmark },
  ];

  return (
    <Shell>
      <div className="space-y-8 px-4 pt-4 lg:px-0">
        <form onSubmit={submit} role="search" className="flex gap-2.5">
          <label className="flex h-13 min-h-12 flex-1 items-center gap-3 rounded-full border border-primary/50 bg-surface px-4 shadow-[0_0_24px_-10px_var(--glow)] focus-within:border-primary focus-within:shadow-[0_0_28px_-6px_var(--glow)]">
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search for books, authors, or genres..."
              aria-label="Search for books, authors, or genres"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          <Link
            to="/search"
            aria-label="Filters"
            className="grid size-12 place-items-center rounded-full border border-primary/50 bg-surface text-[#bd35ff] transition-transform active:scale-95"
          >
            <SlidersHorizontal className="size-5" />
          </Link>
        </form>

        <HeroCarousel slides={slides} />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quick.map((c) => (
            <Link
              key={c.label}
              to={c.to}
              search={c.search as never}
              className="group flex items-center gap-3 rounded-3xl border border-border bg-[linear-gradient(145deg,rgb(139_25_255/0.16),transparent)] bg-surface p-4 transition-all duration-200 active:scale-95 hover:border-primary/50 hover:shadow-[0_0_26px_-12px_var(--glow)]"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/20 text-[#bd35ff]">
                <c.icon className="size-5" />
              </span>
              <span className="text-sm font-semibold">{c.label}</span>
            </Link>
          ))}
        </div>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-semibold">Trending Now</h2>
            <Link to="/search" className="text-sm font-medium text-[#bd35ff]">
              See All
            </Link>
          </div>
          {trending.length ? (
            <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
              {trending.map((b, i) => {
                const author = authors.find((a) => a.id === b.authorId);
                return (
                  <article
                    key={b.id}
                    className="w-40 shrink-0 snap-start rounded-3xl border border-border bg-surface p-3 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 lg:w-auto"
                  >
                    <Link to="/book/$bookId" params={{ bookId: b.id }} className="relative block">
                      <BookCover title={b.title} author={author?.name} hue={b.hue} kind={b.kind} coverUrl={b.coverUrl} />
                      {i === 0 && b.readers > 0 ? (
                        <span className="absolute left-2 top-2 rounded-full trace-gradient px-2.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                          Trending
                        </span>
                      ) : null}
                    </Link>
                    <h3 className="mt-3 line-clamp-1 font-display text-base font-semibold">{b.title}</h3>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{author?.name}</p>
                    {b.rating > 0 || b.readers > 0 ? (
                      <p className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                        {b.rating > 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <Star className="size-3 fill-accent text-accent" />
                            {b.rating.toFixed(1)}
                          </span>
                        ) : null}
                        {b.readers > 0 ? <span>{formatCount(b.readers)} reads</span> : null}
                      </p>
                    ) : null}
                    <Link
                      to="/book/$bookId/read"
                      params={{ bookId: b.id }}
                      className="mt-3 flex h-10 items-center justify-center rounded-full trace-gradient text-sm font-semibold text-primary-foreground transition-transform active:scale-95"
                    >
                      Read Now
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="size-6" />}
              line="No books have been published yet. Be the first to share a story."
              action={
                <Link to="/create" className="inline-flex h-11 items-center gap-2 rounded-full trace-gradient px-5 text-sm font-semibold text-primary-foreground">
                  <Plus className="size-4" /> Upload a book
                </Link>
              }
            />
          )}
        </section>

        {featuredCommunity ? (
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-2xl font-semibold">Recommended Communities</h2>
              <Link to="/community" className="text-sm font-medium text-[#bd35ff]">
                See All
              </Link>
            </div>
            <article className="relative isolate overflow-hidden rounded-3xl border border-primary/30 bg-surface">
              {featuredCommunity.coverUrl ? (
                <img src={featuredCommunity.coverUrl} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
              ) : (
                <SunsetScene className="absolute inset-0 -z-10 size-full object-cover" />
              )}
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
              <div className="flex min-h-48 flex-col justify-end gap-3 p-5">
                <div>
                  <h3 className="font-display text-2xl font-semibold">{featuredCommunity.name}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-white/80">{featuredCommunity.description}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/80">
                    <Users className="size-3.5" /> {formatCount(featuredCommunity.members)} members
                  </p>
                </div>
                <JoinButton communityId={featuredCommunity.id} name={featuredCommunity.name} className="w-fit" />
              </div>
            </article>
            {otherCommunities.length ? (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {otherCommunities.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-3xl border border-border bg-surface p-3.5">
                    <Link to="/community" className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{formatCount(c.members)} members</p>
                    </Link>
                    <JoinButton communityId={c.id} name={c.name} />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </Shell>
  );
}
