import { AppMenu } from "@/components/layout/AppMenu";
import { getCurrentUser } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";

/** Reads the session, so it must render inside <Suspense> (Cache Components). */
export async function HeaderAuth() {
  const user = await getCurrentUser();
  return <AppMenu user={user && { name: user.name, email: user.email, unit: user.unit }} providers={enabledProviders()} />;
}

/** Same footprint as the menu button, so nothing shifts when the session resolves. */
export function HeaderAuthFallback() {
  return <span aria-hidden="true" className="-mr-1 block size-10 rounded-full border border-line" />;
}
