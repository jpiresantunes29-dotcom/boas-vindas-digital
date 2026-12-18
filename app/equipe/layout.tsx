import type { Metadata } from "next";
import { PARTE_EQUIPE } from "@/lib/seo/partes";

export const metadata: Metadata = PARTE_EQUIPE;

export default function LayoutEquipe({ children }: LayoutProps<"/equipe">) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 area-larga lg:max-w-[min(94vw,110rem)] lg:px-8 pt-0 pb-8 text-[1.125rem] leading-relaxed">
      {children}
    </main>
  );
}
