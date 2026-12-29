"use client";

import { useFormStatus } from "react-dom";
import { Loader2Icon, LogOutIcon } from "lucide-react";
import { oublierParcours } from "@/lib/parcours";
import { oublierPositions } from "@/lib/position";
import { abonnementActuel, oublierPlusTard } from "@/lib/notifications";
import { signOutAction } from "@/server/actions/auth.action";

export function SignOutButton() {
  const oublier = () => {
    oublierParcours();
    oublierPositions();
    oublierPlusTard();
  };
  return (
    <form action={async () => signOutAction((await abonnementActuel())?.endpoint ?? null)} onSubmit={oublier}>
      <Bouton />
    </form>
  );
}

function Bouton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground disabled:opacity-60"
    >
      {pending ? <Loader2Icon className="size-4 animate-spin" /> : <LogOutIcon className="size-4" />}
      Se déconnecter
    </button>
  );
}
