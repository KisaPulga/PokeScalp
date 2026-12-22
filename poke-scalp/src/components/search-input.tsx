"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { hrefAvec } from "@/lib/url";

// Champ de recherche synchronisé avec le paramètre `q` de l'URL (la page relit les données).
export function SearchInput({
  value,
  params,
  placeholder = "Rechercher un produit, une carte, une série…",
}: {
  value: string;
  // Autres paramètres de l'URL à conserver (la pagination repart à 1).
  params: Record<string, string | number | undefined>;
  placeholder?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = useState(value);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    // Déjà à jour dans l'URL : rien à faire (premier affichage, retour arrière...).
    if (text.trim() === value) return;
    const timer = setTimeout(() => {
      startTransition(() => router.replace(hrefAvec(pathname, params, { q: text.trim(), page: null }), { scroll: false }));
    }, 200);
    return () => clearTimeout(timer);
    // On ne relance la recherche que lorsque le texte change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <InputGroup className="h-11 md:h-10">
      <InputGroupAddon>
        {pending ? <Loader2Icon className="animate-spin" /> : <SearchIcon />}
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label="Rechercher"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={100}
      />
      {text && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Effacer la recherche" onClick={() => setText("")}>
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
