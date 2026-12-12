import { getCurrentUser } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";
import { SignInDialog } from "./SignInDialog";
import { UserMenu } from "./UserMenu";

/** Reads the session, so it must render inside <Suspense> (Cache Components). */
export async function HeaderAuth() {
  const user = await getCurrentUser();
  if (user) return <UserMenu name={user.name} email={user.email} unit={user.unit} />;
  return <SignInDialog providers={enabledProviders()} handleOAuthErrors />;
}

export function HeaderAuthFallback() {
  return <span aria-hidden="true" className="block h-9 w-24 rounded-full border border-line" />;
}
