"use client";

import { useState, type ComponentProps } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { LienEnCours } from "./lien-en-cours";

// Lien d'une longue liste. La page est préparée dès qu'on vise le lien (survol, doigt posé, clavier), donc un peu
// avant le clic : préparer d'avance chaque ligne ferait trop de lectures. Le lien s'estompe dès le clic, tant que la
// page n'est pas affichée.
export function LienPrepare({ onPointerEnter, onTouchStart, onFocus, className, children, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [vise, setVise] = useState(false);
  return (
    <Link
      {...props}
      className={cn(className, "has-data-en-cours:opacity-60")}
      prefetch={vise ? true : "auto"}
      onPointerEnter={(e) => {
        setVise(true);
        onPointerEnter?.(e);
      }}
      onTouchStart={(e) => {
        setVise(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setVise(true);
        onFocus?.(e);
      }}
    >
      {children}
      <LienEnCours />
    </Link>
  );
}
