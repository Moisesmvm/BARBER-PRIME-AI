import { ArrowDownRight, ArrowUpRight, CalendarCheck2, Clock3, DollarSign, Users, Plus, MoreHorizontal, TrendingUp, Scissors } from "lucide-react";
import { formatCurrencyFromCents } from "@/lib/utils";

const metrics = [
  { label: "Faturamento do mês", value: formatCurrencyFromCents(1847500), change: "+12,8%", note: "em relação ao mês passado", icon: DollarSign, positive: true },
  { label: "Agendamentos", value: "248", change: "+8,2%", note: "em relação ao mês passado", icon: CalendarCheck2, positive: true },
  { label: "Clientes ativos", value: "186", change: "+5,4%", note: "em relação ao mês passado", icon: Users, positive: true },
  { label: "Ticket médio", value: formatCurrencyFromCents(7450), change: "-2,1%", note: "em relação ao mês passado", icon: TrendingUp, positive: false }
];

const appointments = [
  { time: "09:00", name: "Rafael Oliveira", service: "Corte + barba", professional: "Lucas Mendes", status: "Confirmado", color: "bg-emerald-50 text-emerald-700" },
  { time: "09:30", name: "André Costa", service: "Corte tradicional", professional: "Marcos Lima", status: "Em atendimento", color: "bg-amber-50 text-amber-800" },
  { time: "10:00", name: "Pedro Henrique", service: "Degradê", professional: "Lucas Mendes", status: "Aguardando", color: "bg-stone-100 text-stone-600" },
  { time: "10:30", name: "Felipe Santos", service: "Barba", professional: "João Pedro", status: "Confirmado", color: "bg-emerald-50 text-emerald-700" }
];

export default function DashboardPage() {
  return <div className="space-y-8">
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><div className="mb-2 flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /><span className="text-[10px] font-bold tracking-[0.2em] text-stone-500">PAINEL DE CONTROLE</span></div><h2 className="text-2xl font-semibold tracking-tight text-ink md:text-[30px]">Bom dia, administrador.</h2><p className="mt-1.5 text-sm text-muted">Acompanhe o desempenho da sua barbearia.</p></div>
      <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-stone-700"><Plus size={16} /> Novo agendamento</button>
    </section>

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => { const Icon = metric.icon; const ChangeIcon = metric.positive ? ArrowUpRight : ArrowDownRight; return <article key={metric.label} className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-soft"><div className="flex items-center justify-between"><span className="text-xs font-medium text-muted">{metric.label}</span><span className="rounded-xl bg-stone-100 p-2.5 text-stone-600"><Icon size={17} /></span></div><p className="mt-5 text-[26px] font-semibold tracking-tight text-ink">{metric.value}</p><div className="mt-2 flex flex-wrap items-center gap-1.5"><span className={metric.positive ? "inline-flex items-center text-[11px] font-semibold text-emerald-700" : "inline-flex items-center text-[11px] font-semibold text-rose-600"}><ChangeIcon size={13} />{metric.change}</span><span className="text-[10px] text-stone-400">{metric.note}</span></div></article>; })}
    </section>

    <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
      <article className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-soft md:p-6">
        <div className="flex items-start justify-between"><div><h3 className="text-sm font-semibold text-ink">Movimento financeiro</h3><p className="mt-1 text-xs text-muted">Receita ao longo dos últimos 7 dias</p></div><button aria-label="Mais opções" className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"><MoreHorizontal size={18} /></button></div>
        <div className="mt-7 flex h-[190px] items-end gap-3 border-b border-stone-100 pb-2 sm:gap-5">
          {[42, 61, 48, 78, 57, 88, 70].map((height, index) => <div key={index} className="group flex h-full flex-1 flex-col justify-end"><div className="relative w-full rounded-t-lg bg-[#e9e3d9] transition group-hover:bg-accent" style={{ height: height + "%" }} /><span className="mt-3 text-center text-[10px] text-stone-400">{["Qui", "Sex", "Sáb", "Dom", "Seg", "Ter", "Qua"][index]}</span></div>)}
        </div>
        <div className="mt-5 flex items-center justify-between"><div><p className="text-[10px] text-muted">Receita nesta semana</p><p className="mt-1 text-lg font-semibold text-ink">{formatCurrencyFromCents(428500)}</p></div><span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700"><ArrowUpRight size={13} /> 9,6%</span></div>
      </article>

      <article className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-soft md:p-6">
        <div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold text-ink">Resumo de hoje</h3><p className="mt-1 text-xs text-muted">Quarta-feira, 2 de dezembro</p></div><span className="rounded-xl bg-stone-100 p-2.5 text-stone-600"><Clock3 size={17} /></span></div>
        <div className="mt-6 space-y-5">
          {[{ label: "Agendamentos", value: "18", detail: "12 concluídos" }, { label: "Em atendimento", value: "02", detail: "Neste momento" }, { label: "Aguardando confirmação", value: "04", detail: "Precisam de atenção" }].map((item) => <div key={item.label} className="flex items-center justify-between border-b border-stone-100 pb-4 last:border-0 last:pb-0"><div><p className="text-xs font-medium text-ink">{item.label}</p><p className="mt-1 text-[10px] text-muted">{item.detail}</p></div><strong className="text-xl font-semibold text-ink">{item.value}</strong></div>)}
        </div>
      </article>
    </section>

    <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-soft md:p-6">
      <div className="mb-5 flex items-center justify-between"><div><h3 className="text-sm font-semibold text-ink">Próximos atendimentos</h3><p className="mt-1 text-xs text-muted">Agenda demonstrativa de hoje</p></div><a href="/agenda" className="text-xs font-semibold text-accent-dark hover:underline">Ver agenda completa</a></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead><tr className="border-b border-stone-100 text-[10px] font-semibold uppercase tracking-wider text-stone-400"><th className="pb-3">Horário</th><th className="pb-3">Cliente</th><th className="pb-3">Serviço</th><th className="pb-3">Profissional</th><th className="pb-3">Status</th></tr></thead><tbody>{appointments.map((item) => <tr key={item.time} className="border-b border-stone-50 last:border-0"><td className="py-4 text-xs font-semibold text-ink">{item.time}</td><td className="py-4 text-xs font-medium text-ink">{item.name}</td><td className="py-4 text-xs text-muted">{item.service}</td><td className="py-4 text-xs text-muted">{item.professional}</td><td className="py-4"><span className={"rounded-lg px-2.5 py-1.5 text-[10px] font-semibold " + item.color}>{item.status}</span></td></tr>)}</tbody></table></div>
      <p className="mt-4 text-[10px] text-stone-400">* Informações fictícias para demonstração da interface. Nenhuma operação real foi realizada.</p>
    </section>
    <div className="flex items-center gap-2 rounded-xl border border-[#eadfcd] bg-[#f4eee5] px-4 py-3 text-[11px] text-[#80633e]"><Scissors size={15} /><span>BARBER PRIME AI está em fase inicial de desenvolvimento. Os indicadores acima são dados demonstrativos.</span></div>
  </div>;
}
