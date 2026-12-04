import { LogOutIcon } from "lucide-react";
import { signOutAction } from "@/server/actions/auth.action";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
      >
        <LogOutIcon className="size-4" />
        Se déconnecter
      </button>
    </form>
  );
}
