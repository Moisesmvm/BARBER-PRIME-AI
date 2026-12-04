import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";

export const metadata: Metadata = {
  title: "BARBER PRIME AI | Gestão inteligente para barbearias",
  description: "Plataforma de gestão, agenda e inteligência para barbearias."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><Sidebar /><div className="min-h-screen lg:pl-[258px]"><Topbar /><main className="mx-auto max-w-[1440px] p-5 md:p-9">{children}</main></div></body></html>;
}
