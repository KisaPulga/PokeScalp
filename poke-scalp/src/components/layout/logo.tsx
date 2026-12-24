import Image from "next/image";
import Link from "next/link";

// Nom de l'app comme sur le logo : « Poke » en blanc, « Scalp » en or.
export function NomApp({ className }: { className?: string }) {
  return (
    <span className={className}>
      Poke<span className="texte-or">Scalp</span>
    </span>
  );
}

export function Logo({ href = "/main" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
      <Image src="/logo-petit.webp" alt="" width={114} height={99} unoptimized className="h-8 w-auto" />
      <NomApp className="text-lg" />
    </Link>
  );
}
