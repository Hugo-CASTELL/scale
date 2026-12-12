import { SiteNav } from "@/components/layout/SiteNav";
import { getCurrentUser } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";

/** Reads the session, so it must render inside <Suspense> (Cache Components). */
export async function HeaderAuth() {
  const user = await getCurrentUser();
  return <SiteNav user={user && { name: user.name, email: user.email, unit: user.unit }} providers={enabledProviders()} />;
}

/** Same footprint as the nav (search, menu button; the search field from lg up), so nothing shifts when the session resolves. */
export function HeaderAuthFallback() {
  return (
    <div aria-hidden="true" className="flex flex-1 items-center justify-end gap-2">
      <span className="block size-10 lg:mr-2 lg:h-9 lg:w-48 lg:rounded-full lg:border lg:border-line xl:w-60" />
      <span className="-mr-1 block size-10 rounded-full border border-line" />
    </div>
  );
}
