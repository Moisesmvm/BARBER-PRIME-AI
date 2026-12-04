"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, Clock3, Save, Plus, Trash2, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";

type Shop = { id: string; name: string; timezone: string; role: string };
type Professional = { id: string; displayName: string };
type Interval = { weekday: number; startMinute: number; endMinute: number };
type ProfessionalInterval = Interval & { professionalId: string };
type BreakInterval = Interval & { title?: string };
type ProfessionalBreak = BreakInterval & { professionalId: string };
type ScheduleBlock = {
  id: string; type: string; title: string | null; startsAt: string; endsAt: string;
  professional: { id: string; displayName: string } | null;
};
type DayState = { weekday: number; enabled: boolean; start: string; end: string; breakEnabled: boolean; breakStart: string; breakEnd: string };
type Notice = { kind: "success" | "error"; message: string } | null;

const days = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const blankDays = (): DayState[] => days.map((_, weekday) => ({
  weekday, enabled: false, start: "09:00", end: "18:00",
  breakEnabled: false, breakStart: "12:00", breakEnd: "13:00"
}));
const toMinute = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};
const fromMinute = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const toDayState = (hours: Interval[], breaks: BreakInterval[]): DayState[] => {
  const result = blankDays();
  for (const hour of hours) {
    const day = result[hour.weekday];
    if (day && !day.enabled) {
      day.enabled = true;
      day.start = fromMinute(hour.startMinute);
      day.end = fromMinute(hour.endMinute);
    }
  }
  for (const item of breaks) {
    const day = result[item.weekday];
    if (day && !day.breakEnabled) {
      day.breakEnabled = true;
      day.breakStart = fromMinute(item.startMinute);
      day.breakEnd = fromMinute(item.endMinute);
    }
  }
  return result;
};

export default function ScheduleSettingsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState("");
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState("");
  const [shopDays, setShopDays] = useState<DayState[]>(blankDays());
  const [professionalDays, setProfessionalDays] = useState<DayState[]>(blankDays());
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [blockType, setBlockType] = useState("TIME_OFF");
  const [blockProfessional, setBlockProfessional] = useState("");
  const [blockTitle, setBlockTitle] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const selectedShop = useMemo(() => shops.find((shop) => shop.id === shopId), [shops, shopId]);

  const loadShops = useCallback(async () => {
    const response = await fetch("/api/shops", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar suas unidades.");
    setShops(data.shops);
    if (data.shops.length) setShopId((current) => current || data.shops[0].id);
  }, []);

  const loadSchedule = useCallback(async (currentShopId: string) => {
    const [scheduleResponse, blocksResponse] = await Promise.all([
      fetch(`/api/shops/${currentShopId}/schedule`, { cache: "no-store" }),
      fetch(`/api/shops/${currentShopId}/schedule/blocks`, { cache: "no-store" })
    ]);
    const [schedule, blockData] = await Promise.all([scheduleResponse.json(), blocksResponse.json()]);
    if (!scheduleResponse.ok) throw new Error(schedule.error || "Não foi possível carregar o expediente.");
    if (!blocksResponse.ok) throw new Error(blockData.error || "Não foi possível carregar os bloqueios.");
    setProfessionals(schedule.professionals);
    setShopDays(toDayState(schedule.businessHours, schedule.shopBreaks));
    setBlocks(blockData.blocks);
    setSelectedProfessional((current) =>
      current && schedule.professionals.some((item: Professional) => item.id === current)
        ? current
        : schedule.professionals[0]?.id || ""
    );
    return schedule;
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await loadShops();
      } catch (error) {
        if (active) setNotice({ kind: "error", message: error instanceof Error ? error.message : "Falha ao carregar unidades." });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [loadShops]);

  useEffect(() => {
    if (!shopId) return;
    let active = true;
    void (async () => {
      setLoading(true);
      try {
        const schedule = await loadSchedule(shopId);
        const professionalHours = schedule.professionalHours.filter((item: ProfessionalInterval) => item.professionalId === selectedProfessional);
        const professionalBreaks = schedule.professionalBreaks.filter((item: ProfessionalBreak) => item.professionalId === selectedProfessional);
        if (active) setProfessionalDays(toDayState(professionalHours, professionalBreaks));
      } catch (error) {
        if (active) setNotice({ kind: "error", message: error instanceof Error ? error.message : "Erro ao carregar configuração." });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [shopId, loadSchedule, selectedProfessional]);

  const updateDay = (setter: (value: DayState[]) => void, values: DayState[], weekday: number, patch: Partial<DayState>) => {
    setter(values.map((day) => day.weekday === weekday ? { ...day, ...patch } : day));
  };

  const saveSchedule = async () => {
    if (!shopId) return;
    setSaving(true);
    setNotice(null);
    try {
      const businessHours = shopDays.filter((day) => day.enabled).map((day) => ({
        weekday: day.weekday, startMinute: toMinute(day.start), endMinute: toMinute(day.end)
      }));
      const shopBreaks = shopDays.filter((day) => day.enabled && day.breakEnabled).map((day) => ({
        weekday: day.weekday, startMinute: toMinute(day.breakStart), endMinute: toMinute(day.breakEnd), title: "Intervalo"
      }));
      const professionalHours = professionalDays.filter((day) => day.enabled).map((day) => ({
        professionalId: selectedProfessional, weekday: day.weekday,
        startMinute: toMinute(day.start), endMinute: toMinute(day.end)
      }));
      const professionalBreaks = professionalDays.filter((day) => day.enabled && day.breakEnabled).map((day) => ({
        professionalId: selectedProfessional, weekday: day.weekday,
        startMinute: toMinute(day.breakStart), endMinute: toMinute(day.breakEnd), title: "Intervalo"
      }));
      const response = await fetch(`/api/shops/${shopId}/schedule`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessHours, professionalHours, shopBreaks, professionalBreaks })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setNotice({ kind: "success", message: "Expediente e jornadas salvos com sucesso." });
      await loadSchedule(shopId);
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Erro ao salvar configuração." });
    } finally {
      setSaving(false);
    }
  };

  const createBlock = async () => {
    if (!shopId || !blockStart || !blockEnd) {
      setNotice({ kind: "error", message: "Informe a data e o horário inicial e final do bloqueio." });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/shops/${shopId}/schedule/blocks`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: blockType, title: blockTitle || undefined,
          professionalId: blockProfessional || null,
          startsAt: new Date(blockStart).toISOString(), endsAt: new Date(blockEnd).toISOString()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível criar o bloqueio.");
      setBlockTitle(""); setBlockStart(""); setBlockEnd("");
      await loadSchedule(shopId);
      setNotice({ kind: "success", message: "Bloqueio cadastrado." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Erro ao cadastrar bloqueio." });
    } finally {
      setSaving(false);
    }
  };

  const deleteBlock = async (blockId: string) => {
    if (!shopId) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/shops/${shopId}/schedule/blocks/${blockId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível remover o bloqueio.");
      await loadSchedule(shopId);
      setNotice({ kind: "success", message: "Bloqueio removido." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Erro ao remover bloqueio." });
    } finally {
      setSaving(false);
    }
  };

  const renderDayRows = (values: DayState[], setter: (value: DayState[]) => void) => (
    <div className="divide-y divide-stone-100">
      {values.map((day) => (
        <div key={day.weekday} className="grid gap-3 py-4 md:grid-cols-[minmax(150px,1fr)_110px_110px_110px] md:items-center">
          <label className="flex items-center gap-3 text-sm font-medium text-ink">
            <input type="checkbox" checked={day.enabled} onChange={(event) => updateDay(setter, values, day.weekday, { enabled: event.target.checked })} className="h-4 w-4 accent-[#C6A15B]" />
            {days[day.weekday]}
          </label>
          <label className="text-xs text-muted">Abre
            <input type="time" value={day.start} disabled={!day.enabled} onChange={(event) => updateDay(setter, values, day.weekday, { start: event.target.value })} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-2 text-sm text-ink disabled:bg-stone-100" />
          </label>
          <label className="text-xs text-muted">Fecha
            <input type="time" value={day.end} disabled={!day.enabled} onChange={(event) => updateDay(setter, values, day.weekday, { end: event.target.value })} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-2 text-sm text-ink disabled:bg-stone-100" />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted md:justify-end">
            <input type="checkbox" checked={day.breakEnabled} disabled={!day.enabled} onChange={(event) => updateDay(setter, values, day.weekday, { breakEnabled: event.target.checked })} className="h-4 w-4 accent-[#C6A15B]" />
            Com intervalo
          </label>
          {day.enabled && day.breakEnabled && <div className="grid grid-cols-2 gap-2 md:col-start-2 md:col-span-2">
            <label className="text-xs text-muted">Início do intervalo<input type="time" value={day.breakStart} onChange={(event) => updateDay(setter, values, day.weekday, { breakStart: event.target.value })} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-2 text-sm text-ink" /></label>
            <label className="text-xs text-muted">Fim do intervalo<input type="time" value={day.breakEnd} onChange={(event) => updateDay(setter, values, day.weekday, { breakEnd: event.target.value })} className="mt-1 w-full rounded-lg border border-stone-200 px-2 py-2 text-sm text-ink" /></label>
          </div>}
        </div>
      ))}
    </div>
  );

  if (loading && shops.length === 0) return <div className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-muted">Carregando configurações da agenda...</div>;

  return <div className="space-y-6">
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-stone-500"><CalendarClock size={14} /> CONFIGURAÇÃO DA AGENDA</div><h1 className="text-2xl font-semibold tracking-tight text-ink md:text-[30px]">Expediente e disponibilidade</h1><p className="mt-1.5 text-sm text-muted">Defina os horários de funcionamento e os períodos indisponíveis.</p></div>
      {shops.length > 1 && <select value={shopId} onChange={(event) => setShopId(event.target.value)} className="rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm">{shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}</select>}
    </section>

    {notice && <div role="status" className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${notice.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
      {notice.kind === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}{notice.message}
    </div>}

    {!shops.length ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">Nenhuma barbearia ativa foi encontrada para sua conta. Entre com um usuário vinculado a uma unidade.</div> : <>
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-3 flex items-center gap-3"><span className="rounded-xl bg-stone-100 p-2.5 text-stone-700"><Clock3 size={18} /></span><div><h2 className="text-sm font-semibold text-ink">Funcionamento da barbearia</h2><p className="text-xs text-muted">{selectedShop?.name} · Fuso horário {selectedShop?.timezone}</p></div></div>
        {renderDayRows(shopDays, setShopDays)}
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-4"><h2 className="text-sm font-semibold text-ink">Jornada individual do profissional</h2><p className="mt-1 text-xs text-muted">O profissional só poderá receber agendamentos dentro destes horários.</p></div>
        {professionals.length ? <>
          <select value={selectedProfessional} onChange={(event) => setSelectedProfessional(event.target.value)} className="mb-3 w-full max-w-sm rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm">
            {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.displayName}</option>)}
          </select>
          {renderDayRows(professionalDays, setProfessionalDays)}
        </> : <p className="rounded-xl bg-stone-50 p-4 text-sm text-muted">Cadastre profissionais antes de configurar jornadas individuais.</p>}
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-4"><h2 className="text-sm font-semibold text-ink">Folgas, férias e feriados</h2><p className="mt-1 text-xs text-muted">Crie bloqueios para a unidade inteira ou para um profissional específico.</p></div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-muted">Tipo de bloqueio<select value={blockType} onChange={(event) => setBlockType(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm text-ink">
            <option value="TIME_OFF">Folga / férias</option><option value="HOLIDAY">Feriado</option><option value="SPECIAL_CLOSURE">Fechamento especial</option><option value="OTHER">Outro</option>
          </select></label>
          <label className="text-xs text-muted">Aplicar para<select value={blockProfessional} onChange={(event) => setBlockProfessional(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm text-ink">
            <option value="">Toda a barbearia</option>{professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.displayName}</option>)}
          </select></label>
          <label className="text-xs text-muted md:col-span-2">Descrição<input value={blockTitle} onChange={(event) => setBlockTitle(event.target.value)} maxLength={100} placeholder="Ex.: Férias, feriado municipal..." className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm text-ink" /></label>
          <label className="text-xs text-muted">Início<input type="datetime-local" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm text-ink" /></label>
          <label className="text-xs text-muted">Fim<input type="datetime-local" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm text-ink" /></label>
        </div>
        <button onClick={createBlock} disabled={saving} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-xs font-semibold text-white hover:bg-stone-700 disabled:opacity-50"><Plus size={15} /> Cadastrar bloqueio</button>
        <div className="mt-6 border-t border-stone-100 pt-5">
          <h3 className="mb-3 text-xs font-semibold text-ink">Bloqueios cadastrados</h3>
          {blocks.length ? <div className="space-y-2">{blocks.map((block) => <div key={block.id} className="flex flex-col justify-between gap-3 rounded-xl bg-stone-50 p-3 sm:flex-row sm:items-center">
            <div><p className="text-xs font-semibold text-ink">{block.title || block.type} · {block.professional?.displayName || "Toda a barbearia"}</p><p className="mt-1 text-[11px] text-muted">{new Date(block.startsAt).toLocaleString("pt-BR")} até {new Date(block.endsAt).toLocaleString("pt-BR")}</p></div>
            <button onClick={() => deleteBlock(block.id)} disabled={saving} aria-label="Remover bloqueio" className="inline-flex items-center gap-2 self-start rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14} /> Remover</button>
          </div>)}</div> : <p className="text-xs text-muted">Nenhum bloqueio cadastrado.</p>}
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#eadfcd] bg-[#f4eee5] p-4 sm:flex-row sm:items-center">
        <p className="text-xs leading-relaxed text-[#80633e]">As alterações de expediente afetam os horários disponíveis para novos agendamentos e remarcações.</p>
        <button onClick={saveSchedule} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white hover:bg-stone-700 disabled:opacity-50"><Save size={15} /> {saving ? "Salvando..." : "Salvar expediente"}</button>
      </div>
    </>}
    {loading && <div className="fixed bottom-5 right-5 flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-xs text-white shadow-lg"><RefreshCw size={14} className="animate-spin" /> Atualizando agenda</div>}
  </div>;
}
