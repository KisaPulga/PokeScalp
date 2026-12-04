"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signInAction } from "@/server/actions/auth.action";

export default function SignIn() {
  // state : ce que l'action renvoie (erreur éventuelle)
  // action : signInAction enveloppée par React, à passer au <form>
  // pending : true pendant l'exécution de l'action
  const [state, action, pending] = useActionState(signInAction, null);

  return (
    <>
      <h1>Connexion</h1>
      <Suspense fallback={null}>
        <ConfirmationError />
      </Suspense>
      <form action={action}>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Mot de passe
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        {state?.error && <p className="auth-error">{state.error}</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Connexion..." : "Se connecter"}
        </button>
      </form>
      <p className="auth-switch">
        Pas encore de compte ? <Link href="/signup">Inscris-toi</Link>
      </p>
    </>
  );
}

// Affiché quand le lien de confirmation reçu par email est invalide ou expiré.
function ConfirmationError() {
  const searchParams = useSearchParams();
  if (searchParams.get("erreur") !== "confirmation") return null;
  return <p className="auth-error">Lien de confirmation invalide ou expiré.</p>;
}
