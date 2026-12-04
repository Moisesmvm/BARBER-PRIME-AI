"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays, BarChart3, Scissors, Users, Wallet, Clock3,
  Package, Gift, Settings, Sparkles, LayoutDashboard, Menu, X
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const groups = [
  { label: "VISÃO GERAL", items: [{ label: "Dashboard", href: "/", icon: LayoutDashboard }] },
  { label: "GESTÃO", items: [
    { label: "Expediente", href: "/agenda/configuracao", icon: Clock3 },
    { label: "Agenda", href: "/agenda", icon: CalendarDays },
    { label: "Clientes", href: "/clientes", icon: Users },
    { label: "Serviços", href: "/servicos", icon: Scissors },
    { label: "Financeiro", href: "/financeiro", icon: Wallet },
    { label: "Estoque", href: "/estoque", icon: Package },
    { label: "Fidelidade", href: "/fidelidade", icon: Gift }
  ]},
  { label: "INTELIGÊNCIA", items: [
    { label: "Consultoria com IA", href: "/ia", icon: Sparkles },
    { label: "Relatórios", href: "/relatorios", icon: BarChart3 }
  ]}
];

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="fixed left-4 top-4 z-40 rounded-xl border border-stone-200 bg-white p-2.5 text-stone-700 shadow-sm lg:hidden">
        <Menu size={19} />
      </button>
      {open && <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-black/30 lg:hidden" />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-[258px] flex-col border-r border-stone-200/80 bg-white px-5 py-6 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="mb-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ink text-accent"><Scissors size={20} /></span>
            <span><strong className="block text-sm tracking-[0.16em] text-ink">BARBER PRIME</strong><small className="text-[10px] font-semibold tracking-[0.24em] text-muted">INTELLIGENCE</small></span>
          </Link>
          <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="text-stone-400 lg:hidden"><X size={19} /></button>
        </div>
        <nav className="flex-1 space-y-8">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.18em] text-stone-400">{group.label}</p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition", active ? "bg-ink text-white shadow-sm" : "text-stone-600 hover:bg-stone-100 hover:text-ink")}>
                    <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.label === "Consultoria com IA" && <span className="ml-auto rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">IA</span>}
                  </Link>;
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="rounded-2xl bg-stone-50 p-4">
          <div className="mb-2 flex items-center gap-2 text-ink"><Settings size={15} /><span className="text-xs font-semibold">Configurações</span></div>
          <p className="text-[11px] leading-relaxed text-muted">Sua barbearia, sua equipe e suas preferências em um só lugar.</p>
        </div>
        <div className="mt-5 flex items-center gap-3 border-t border-stone-100 pt-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8dfd2] text-xs font-bold text-[#725536]">BP</div>
          <div><p className="text-xs font-semibold text-ink">Barbearia Prime</p><p className="text-[10px] text-muted">Ambiente demonstrativo</p></div>
        </div>
      </aside>
    </>
  );
}
