import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NEW_OPERATION_HREF } from "@/lib/navigation";

export function NewOperationButton({ className }: { className?: string }) {
  return (
    <Link href={NEW_OPERATION_HREF} prefetch className={cn(buttonVariants({ variant: "or", size: "lg" }), "w-full", className)}>
      <PlusIcon />
      Nouvelle opération
    </Link>
  );
}
