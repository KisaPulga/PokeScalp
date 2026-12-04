"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUpAction } from "@/server/actions/auth.action";

export default function SignUp() {
  const [state, action, pending] = useActionState(signUpAction, null);

  if (state?.message) {
    return (
      <>
        <h1>Inscription</h1>
        <p className="auth-success">{state.message}</p>
        <p className="auth-switch">
          <Link href="/signin">Retour à la connexion</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1>Inscription</h1>
      <form action={action}>
        <label>
          Pseudo
          <input type="text" name="pseudo" autoComplete="username" minLength={3} maxLength={30} required />
        </label>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Mot de passe
          <input type="password" name="password" autoComplete="new-password" minLength={8} required />
        </label>
        {state?.error && <p className="auth-error">{state.error}</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Inscription..." : "S'inscrire"}
        </button>
      </form>
      <p className="auth-switch">
        Déjà un compte ? <Link href="/signin">Connecte-toi</Link>
      </p>
    </>
  );
}
