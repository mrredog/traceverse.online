import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { useAuth } from "@/hooks/useAuth";
import { getMyDashboard } from "@/lib/profile.functions";

/** The signed-in reader's display name and picture, for greetings and the header. */
export function useMe() {
  const { user, loading } = useAuth();
  const fetchDashboard = useServerFn(getMyDashboard);
  const query = useQuery({
    queryKey: ["my-dashboard", user?.id ?? "anon"],
    queryFn: () => fetchDashboard(),
    enabled: Boolean(user),
    staleTime: 60_000,
  });
  const profile = query.data?.profile;
  const metaName = user?.user_metadata?.display_name;
  const name =
    profile?.displayName ||
    (typeof metaName === "string" && metaName ? metaName : null) ||
    profile?.handle ||
    user?.email?.split("@")[0] ||
    null;
  return { user, loading, name, avatarUrl: profile?.avatarUrl ?? null };
}
