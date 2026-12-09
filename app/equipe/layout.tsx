import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Equipe de visitas",
  robots: { index: false, follow: false },
};

export default function LayoutEquipe({ children }: LayoutProps<"/equipe">) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-6 text-[1.125rem] leading-relaxed">
      {children}
    </main>
  );
}
