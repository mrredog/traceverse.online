import { Link } from "@tanstack/react-router";
import { ChevronRight, Upload, Users } from "lucide-react";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const actions = [
  {
    to: "/create",
    icon: Upload,
    title: "Upload a book",
    text: "PDF, EPUB, DOCX, TXT or Markdown. Add a cover and publish.",
  },
  {
    to: "/community",
    icon: Users,
    title: "Start a community",
    text: "Gather readers around a book, a genre or an idea.",
  },
] as const;

/** The sheet opened by the glowing + button. Lists only actions the app supports. */
export function CreateMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-[2rem] border-border bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <SheetHeader className="text-left">
          <SheetTitle className="font-reading text-2xl">Create on TraceVerse</SheetTitle>
          <SheetDescription>Every story has a home. Start yours.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex flex-col gap-3">
          {actions.map((a) => (
            <Link
              key={a.to}
              to={a.to}
              onClick={() => onOpenChange(false)}
              className="group flex items-center gap-4 rounded-3xl border border-border bg-secondary/50 p-4 transition-all duration-200 active:scale-[0.98] hover:border-primary/50"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl trace-gradient text-primary-foreground shadow-glow">
                <a.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{a.title}</span>
                <span className="block text-xs text-muted-foreground">{a.text}</span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
