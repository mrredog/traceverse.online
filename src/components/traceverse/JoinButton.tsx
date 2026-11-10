import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/hooks/useAuth";
import { catalogueQueryOptions } from "@/lib/catalogue-query";
import { getMyMembership, setMembership } from "@/lib/community.functions";
import { cn } from "@/lib/utils";

/** Join or leave a community, using the real membership functions. Signed-out readers are sent to sign in. */
export function JoinButton({ communityId, name, className }: { communityId: string; name: string; className?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readMembership = useServerFn(getMyMembership);
  const writeMembership = useServerFn(setMembership);
  const [busy, setBusy] = useState(false);

  const key = ["membership", communityId, user?.id ?? "anon"];
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => readMembership({ data: { communityId } }),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const member = data?.member ?? false;

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      await navigate({ to: "/auth" });
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const result = await writeMembership({ data: { communityId, join: !member } });
      queryClient.setQueryData(key, { member: result.member });
      void queryClient.invalidateQueries({ queryKey: catalogueQueryOptions.queryKey });
      toast.success(result.member ? `Joined ${name}` : `Left ${name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update membership");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void toggle(e)}
      disabled={busy}
      aria-pressed={member}
      aria-label={member ? `Leave ${name}` : `Join ${name}`}
      className={cn(
        "inline-flex h-11 min-w-[5.25rem] items-center justify-center gap-1.5 rounded-2xl px-5 text-sm font-semibold transition-all duration-200 active:scale-95 disabled:opacity-60",
        member
          ? "border border-primary/50 bg-primary/15 text-foreground"
          : "trace-gradient text-primary-foreground shadow-glow",
        className,
      )}
    >
      {member ? (
        <>
          <Check className="size-4" aria-hidden /> Joined
        </>
      ) : (
        "Join"
      )}
    </button>
  );
}
