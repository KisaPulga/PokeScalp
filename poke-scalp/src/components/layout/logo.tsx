import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/main" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
      <Image src="/logo.svg" alt="" width={28} height={28} className="size-7" />
      <span className="text-lg">PokeScalp</span>
    </Link>
  );
}
