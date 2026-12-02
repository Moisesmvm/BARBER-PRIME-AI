import { Bell, ChevronDown, Search } from "lucide-react";

export function Topbar() {
  const today = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Fortaleza"
  }).format(new Date());

  return (
    <header className="flex h-[76px] items-center justify-between border-b border-stone-200/80 bg-white/80 px-6 pl-[76px] backdrop-blur md:px-9 md:pl-9">
      <div><p className="text-xs capitalize text-muted">{today}</p><h1 className="mt-0.5 text-lg font-semibold tracking-tight text-ink">Visão geral</h1></div>
      <div className="flex items-center gap-3">
        <button aria-label="Pesquisar" className="hidden rounded-xl border border-stone-200 p-2.5 text-stone-500 hover:bg-stone-50 sm:block"><Search size={17} /></button>
        <button aria-label="Notificações" className="relative rounded-xl border border-stone-200 p-2.5 text-stone-500 hover:bg-stone-50"><Bell size={17} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" /></button>
        <button className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-ink"><span className="hidden sm:inline">Unidade principal</span><ChevronDown size={14} /></button>
      </div>
    </header>
  );
}
