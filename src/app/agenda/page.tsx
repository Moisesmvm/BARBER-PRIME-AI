"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw, X } from "lucide-react";

type Shop = { id: string; name: string; timezone: string; role: string };
type Professional = { id: string; displayName: string };
type Customer = { id: string; name: string; phone: string };
type Service = { id: string; name: string; durationMin: number; priceCents: number };
type Appointment = {
  id: string; startsAt: string; endsAt: string; status: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  notes?: string | null; customer: Customer; service: Service;
  professional: { id: string; displayName: string } | null;
};
type Slot = { startsAt: string; endsAt: string; professionalId: string };
type ViewMode = "day" | "week" | "month";
type Editor = { appointment?: Appointment } | null;

const statusLabels: Record<Appointment["status"], string> = {
  SCHEDULED: "Agendado", CONFIRMED: "Confirmado", COMPLETED: "Concluído",
  CANCELLED: "Cancelado", NO_SHOW: "Não compareceu"
};
const statusStyles: Record<Appointment["status"], string> = {
  SCHEDULED: "border-blue-200 bg-blue-50 text-blue-900",
  CONFIRMED: "border-emerald-200 bg-emerald-50 text-emerald-900",
  COMPLETED: "border-stone-300 bg-stone-100 text-stone-700",
  CANCELLED: "border-rose-200 bg-rose-50 text-rose-900",
  NO_SHOW: "border-orange-200 bg-orange-50 text-orange-900"
};
const pad = (value: number) => String(value).padStart(2, "0");
const dateKey = (date: Date) => date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
const parseDate = (value: string) => new Date(value + "T12:00:00");
const addDays = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
const startOfWeek = (date: Date) => addDays(date, -date.getDay());
const formatDate = (date: Date, options: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat("pt-BR", options).format(date);
const formatTime = (value: string, timeZone = "America/Fortaleza") => new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const dateKeyInTimezone = (value: string | Date, timeZone = "America/Fortaleza") => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function zonedMidnight(date: Date, timeZone: string) {
  const key = dateKey(date);
  const target = Date.parse(key + "T00:00:00Z");
  let candidate = target;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  });
  for (let index = 0; index < 4; index += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
    const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    candidate += target - represented;
  }
  return new Date(candidate);
}
function rangeFor(date: Date, mode: ViewMode, timezone: string) {
  const monthFirst = new Date(date.getFullYear(), date.getMonth(), 1);
  const first = mode === "day" ? date : mode === "week" ? startOfWeek(date) : startOfWeek(monthFirst);
  const after = mode === "day" ? addDays(first, 1) : mode === "week" ? addDays(first, 7) : addDays(first, 42);
  return { from: zonedMidnight(first, timezone).toISOString(), to: zonedMidnight(after, timezone).toISOString() };
}

export default function AgendaPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState("");
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [date, setDate] = useState(dateKey(new Date()));
  const [view, setView] = useState<ViewMode>("week");
  const [professionalFilter, setProfessionalFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Editor>(null);
  const [customerId, setCustomerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [professionalId, setProfessionalId] = useState("");
  const [selectedDate, setSelectedDate] = useState(date);
  const [slot, setSlot] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const shop = useMemo(() => shops.find((item) => item.id === shopId), [shops, shopId]);
  const loadCalendar = useCallback(async (currentShopId: string, currentDate: string, currentView: ViewMode, timezone: string, quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const bounds = rangeFor(parseDate(currentDate), currentView, timezone);
      const response = await fetch("/api/shops/" + currentShopId + "/appointments?from=" + encodeURIComponent(bounds.from) + "&to=" + encodeURIComponent(bounds.to), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar a agenda.");
      setAppointments(data.appointments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao carregar a agenda.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/shops", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar suas unidades.");
        if (!active) return;
        setShops(data.shops);
        setShopId((current) => current || data.shops[0]?.id || "");
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Falha ao carregar unidades.");
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!shopId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [scheduleResponse, customersResponse, servicesResponse] = await Promise.all([
          fetch("/api/shops/" + shopId + "/schedule", { cache: "no-store" }),
          fetch("/api/shops/" + shopId + "/customers", { cache: "no-store" }),
          fetch("/api/shops/" + shopId + "/services", { cache: "no-store" })
        ]);
        const [scheduleData, customerData, serviceData] = await Promise.all([scheduleResponse.json(), customersResponse.json(), servicesResponse.json()]);
        if (!scheduleResponse.ok) throw new Error(scheduleData.error || "Não foi possível carregar os profissionais.");
        if (!customerResponseOk(customersResponse, customerData)) throw new Error(customerData.error || "Não foi possível carregar os clientes.");
        if (!servicesResponse.ok) throw new Error(serviceData.error || "Não foi possível carregar os serviços.");
        if (!active) return;
        setProfessionals(scheduleData.professionals || []);
        setCustomers(customerData.customers || []);
        setServices(serviceData.services || []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Falha ao preparar a agenda.");
      }
    })();
    return () => { active = false; };
  }, [shopId]);

  useEffect(() => {
    const timezone = shop?.timezone;
    if (!shopId || !timezone) return;
    void Promise.resolve().then(() => loadCalendar(shopId, date, view, timezone));
  }, [shopId, date, view, shop?.timezone, loadCalendar]);

  useEffect(() => {
    const timezone = shop?.timezone;
    if (!shopId || !timezone) return;
    const timer = window.setInterval(() => { void loadCalendar(shopId, date, view, timezone, true); }, 60000);
    return () => window.clearInterval(timer);
  }, [shopId, date, view, shop?.timezone, loadCalendar]);

  const visibleProfessionals = useMemo(() =>
    professionalFilter === "all" ? professionals : professionals.filter((item) => item.id === professionalFilter),
  [professionals, professionalFilter]);

  const changeDate = (amount: number) => {
    const current = parseDate(date);
    const next = view === "day" ? addDays(current, amount) : view === "week" ? addDays(current, amount * 7) : new Date(current.getFullYear(), current.getMonth() + amount, 1);
    setDate(dateKey(next));
  };
  const openNew = (day = date, professional = "") => {
    setEditor({});
    setCustomerId("");
    setServiceId("");
    setProfessionalId(professional || (professionalFilter !== "all" ? professionalFilter : professionals[0]?.id || ""));
    setSelectedDate(day);
    setSlot("");
    setSlots([]);
    setNotes("");
    setFormError("");
  };
  const openEdit = (appointment: Appointment) => {
    setEditor({ appointment });
    setCustomerId(appointment.customer.id);
    setServiceId(appointment.service.id);
    setProfessionalId(appointment.professional?.id || "");
    setSelectedDate(dateKeyInTimezone(appointment.startsAt, shop?.timezone || "America/Fortaleza"));
    setSlot(appointment.startsAt);
    setNotes(appointment.notes || "");
    setFormError("");
  };

  useEffect(() => {
    if (!editor || !shopId || !selectedDate || !serviceId || !professionalId) {
      void Promise.resolve().then(() => setSlots([]));
      return;
    }
    let active = true;
    (async () => {
      try {
        const query = new URLSearchParams({ date: selectedDate, serviceId, professionalId });
        const response = await fetch("/api/shops/" + shopId + "/availability?" + query.toString(), { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível consultar os horários.");
        if (active) {
          const available = [...(data.slots || [])] as Slot[];
          const current = editor?.appointment;
          const currentStillMatches = current &&
            current.service.id === serviceId &&
            current.professional?.id === professionalId &&
            dateKeyInTimezone(current.startsAt, shop?.timezone || "America/Fortaleza") === selectedDate &&
            !available.some((item) => item.startsAt === current.startsAt);
          if (currentStillMatches) {
            available.push({ startsAt: current.startsAt, endsAt: current.endsAt, professionalId });
            available.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          }
          setSlots(available);
        }
      } catch (cause) {
        if (active) setFormError(cause instanceof Error ? cause.message : "Falha ao consultar horários.");
      }
    })();
    return () => { active = false; };
  }, [editor, shopId, selectedDate, serviceId, professionalId, shop?.timezone]);

  const saveAppointment = async () => {
    if (!shopId || !customerId || !serviceId || !professionalId || !slot) {
      setFormError("Selecione cliente, serviço, barbeiro e um horário disponível.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const editing = Boolean(editor && editor.appointment);
      const url = editing
        ? "/api/shops/" + shopId + "/appointments/" + editor!.appointment!.id
        : "/api/shops/" + shopId + "/appointments";
      const response = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, serviceId, professionalId, startsAt: new Date(slot).toISOString(), notes })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar o agendamento.");
      setEditor(null);
      await loadCalendar(shopId, date, view, shop?.timezone || "America/Fortaleza", true);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Falha ao salvar agendamento.");
    } finally {
      setSaving(false);
    }
  };

  const cancelAppointment = async () => {
    if (!editor?.appointment || !shopId) return;
    if (!window.confirm("Deseja realmente cancelar este agendamento?")) return;
    setSaving(true);
    try {
      const response = await fetch("/api/shops/" + shopId + "/appointments/" + editor.appointment.id, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível cancelar.");
      setEditor(null);
      await loadCalendar(shopId, date, view, shop?.timezone || "America/Fortaleza", true);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Falha ao cancelar.");
    } finally {
      setSaving(false);
    }
  };

  const daysToShow = useMemo(() => {
    const current = parseDate(date);
    if (view === "day") return [current];
    if (view === "week") return Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(current), index));
    const first = new Date(current.getFullYear(), current.getMonth(), 1);
    const offset = first.getDay();
    return Array.from({ length: 42 }, (_, index) => addDays(first, index - offset));
  }, [date, view]);

  const heading = view === "day"
    ? formatDate(parseDate(date), { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : view === "week"
      ? formatDate(startOfWeek(parseDate(date)), { day: "numeric", month: "short" }) + " – " + formatDate(addDays(startOfWeek(parseDate(date)), 6), { day: "numeric", month: "short", year: "numeric" })
      : formatDate(parseDate(date), { month: "long", year: "numeric" });

  const appointmentsFor = (day: Date, professional: string) => appointments.filter((item) =>
    dateKeyInTimezone(item.startsAt, shop?.timezone || "America/Fortaleza") === dateKey(day) &&
    (professional === "all" ? true : item.professional?.id === professional)
  );

  if (loading && !shopId) return <div className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">Carregando agenda...</div>;

  return <div className="space-y-5">
    <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#9b7941]"><CalendarDays size={15} /> Gestão de horários</div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#171717] md:text-3xl">Agenda inteligente</h1>
        <p className="mt-1 text-sm text-stone-500">Agendamentos, profissionais e disponibilidade em um só lugar.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Unidade" value={shopId} onChange={(event) => setShopId(event.target.value)} className="min-w-40 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm">
          {shops.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button onClick={() => { setRefreshing(true); if (shop) void loadCalendar(shopId, date, view, shop.timezone, true); }} disabled={!shopId || refreshing} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-medium text-stone-700 disabled:opacity-50"><RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Atualizar</button>
        <button onClick={() => openNew()} disabled={!shopId || !professionals.length || !services.length || !customers.length} className="inline-flex items-center gap-2 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"><Plus size={16} /> Novo agendamento</button>
      </div>
    </header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button aria-label="Período anterior" onClick={() => changeDate(-1)} className="rounded-lg border border-stone-200 p-2"><ChevronLeft size={17} /></button>
          <button aria-label="Próximo período" onClick={() => changeDate(1)} className="rounded-lg border border-stone-200 p-2"><ChevronRight size={17} /></button>
          <button onClick={() => setDate(dateKey(new Date()))} className="rounded-lg border border-stone-200 px-3 py-2 text-sm">Hoje</button>
          <h2 className="ml-1 text-base font-semibold capitalize text-stone-800">{heading}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Filtrar barbeiro" value={professionalFilter} onChange={(event) => setProfessionalFilter(event.target.value)} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm">
            <option value="all">Todos os barbeiros</option>
            {professionals.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
          </select>
          <div className="flex rounded-lg border border-stone-200 p-1">
            {(["day", "week", "month"] as ViewMode[]).map((item) => <button key={item} onClick={() => setView(item)} className={"rounded-md px-3 py-1.5 text-xs font-semibold " + (view === item ? "bg-[#171717] text-white" : "text-stone-600 hover:bg-stone-100")}>{item === "day" ? "Dia" : item === "week" ? "Semana" : "Mês"}</button>)}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 border-t border-stone-100 pt-3 text-[11px] text-stone-600">
        {(Object.keys(statusLabels) as Appointment["status"][]).map((status) => <span key={status} className="inline-flex items-center gap-1.5"><span className={"h-2.5 w-2.5 rounded-sm " + statusStyles[status].split(" ")[1]} />{statusLabels[status]}</span>)}
      </div>
      {loading && <p className="mt-3 text-xs text-stone-500">Atualizando horários...</p>}
      {professionals.length === 0 && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Cadastre profissionais e configure o expediente para começar a usar a agenda.</p>}
      {customers.length === 0 && <p className="mt-3 text-sm text-stone-500">Cadastre clientes para criar o primeiro agendamento.</p>}
      {services.length === 0 && <p className="mt-2 text-sm text-stone-500">Cadastre serviços para liberar novos agendamentos.</p>}

      {view === "month" ? <div className="mt-5 grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <div key={day} className="bg-stone-50 p-2 text-center text-[11px] font-semibold text-stone-500">{day}</div>)}
        {daysToShow.map((day) => {
          const dayItems = appointments.filter((item) => dateKey(new Date(item.startsAt)) === dateKey(day) && (professionalFilter === "all" || item.professional?.id === professionalFilter));
          const outside = day.getMonth() !== parseDate(date).getMonth();
          return <button key={dateKey(day)} onClick={() => { setDate(dateKey(day)); setView("day"); }} className={"min-h-24 bg-white p-1.5 text-left hover:bg-amber-50/40 sm:min-h-28 sm:p-2 " + (outside ? "opacity-45" : "")}>
            <span className={"text-xs font-semibold " + (dateKey(day) === dateKey(new Date()) ? "inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171717] text-white" : "text-stone-700")}>{day.getDate()}</span>
            <span className="mt-1 block space-y-1">
              {dayItems.slice(0, 3).map((item) => <span key={item.id} className={"block truncate rounded px-1 py-0.5 text-[9px] sm:text-[10px] " + statusStyles[item.status]}>{formatTime(item.startsAt, shop?.timezone || "America/Fortaleza")} {item.customer.name}</span>)}
              {dayItems.length > 3 && <span className="block text-[9px] text-stone-500">+{dayItems.length - 3} mais</span>}
            </span>
          </button>;
        })}
      </div> : <div className="mt-5 overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid border-b border-stone-200" style={{ gridTemplateColumns: "72px repeat(" + Math.max(visibleProfessionals.length, 1) + ", minmax(180px, 1fr))" }}>
            <div className="p-3 text-xs font-semibold text-stone-400">HORÁRIO</div>
            {visibleProfessionals.map((professional) => <div key={professional.id} className="border-l border-stone-100 p-3 text-sm font-semibold text-stone-800">{professional.displayName}</div>)}
          </div>
          {daysToShow.map((day) => <div key={dateKey(day)} className="border-b border-stone-200">
            {view === "week" && <div className="sticky left-0 bg-stone-50 px-3 py-2 text-xs font-bold capitalize text-stone-700">{formatDate(day, { weekday: "long", day: "2-digit", month: "short" })}</div>}
            <div className="grid" style={{ gridTemplateColumns: "72px repeat(" + Math.max(visibleProfessionals.length, 1) + ", minmax(180px, 1fr))" }}>
              <div className="space-y-7 py-3 text-right text-[10px] text-stone-400">{["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"].map((time) => <div key={time} className="pr-3">{time}</div>)}</div>
              {visibleProfessionals.map((professional) => {
                const items = appointmentsFor(day, professional.id);
                return <div key={professional.id} className="min-h-48 space-y-2 border-l border-stone-100 p-2">
                  <button onClick={() => openNew(dateKey(day), professional.id)} className="mb-1 w-full rounded-lg border border-dashed border-stone-200 py-1.5 text-[10px] text-stone-500 hover:border-[#C6A15B] hover:text-stone-900">+ Agendar</button>
                  {items.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((item) => <button key={item.id} onClick={() => openEdit(item)} className={"block w-full rounded-lg border p-2 text-left " + statusStyles[item.status]}>
                    <span className="block text-[11px] font-bold">{formatTime(item.startsAt)} – {formatTime(item.endsAt, shop?.timezone || "America/Fortaleza")}</span>
                    <span className="mt-0.5 block truncate text-xs font-semibold">{item.customer.name}</span>
                    <span className="block truncate text-[10px]">{item.service.name} · {statusLabels[item.status]}</span>
                  </button>)}
                  {items.length === 0 && <p className="py-5 text-center text-[10px] text-stone-300">Sem agendamentos</p>}
                </div>;
              })}
              {visibleProfessionals.length === 0 && <div className="border-l border-stone-100 p-5 text-sm text-stone-400">Nenhum profissional disponível.</div>}
            </div>
          </div>)}
        </div>
      </div>}
    </section>

    {editor && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditor(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="appointment-editor-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
        <header className="mb-5 flex items-center justify-between">
          <div><h2 id="appointment-editor-title" className="text-lg font-semibold text-stone-900">{editor.appointment ? "Editar agendamento" : "Novo agendamento"}</h2><p className="text-xs text-stone-500">Os horários são consultados na disponibilidade real da unidade.</p></div>
          <button aria-label="Fechar" onClick={() => setEditor(null)} className="rounded-lg p-2 hover:bg-stone-100"><X size={18} /></button>
        </header>
        <div className="space-y-4">
          <label className="block text-sm font-medium text-stone-700">Cliente
            <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-stone-200 p-2.5" disabled={Boolean(editor.appointment)}>
              <option value="">Selecione o cliente</option>{customers.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.phone}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-stone-700">Serviço
            <select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setSlot(""); }} className="mt-1.5 w-full rounded-lg border border-stone-200 p-2.5">
              <option value="">Selecione o serviço</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.durationMin} min · {money(item.priceCents)}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-stone-700">Barbeiro
            <select value={professionalId} onChange={(event) => { setProfessionalId(event.target.value); setSlot(""); }} className="mt-1.5 w-full rounded-lg border border-stone-200 p-2.5">
              <option value="">Selecione o barbeiro</option>{professionals.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-stone-700">Data
            <input type="date" value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); setSlot(""); }} className="mt-1.5 w-full rounded-lg border border-stone-200 p-2.5" />
          </label>
          <div>
            <p className="mb-2 text-sm font-medium text-stone-700">Horários disponíveis</p>
            {(!serviceId || !professionalId) ? <p className="rounded-lg bg-stone-50 p-3 text-xs text-stone-500">Escolha o serviço e o barbeiro para consultar os horários.</p>
              : slots.length === 0 ? <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Nenhum horário livre para esta seleção. Tente outra data.</p>
              : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((item) => <button key={item.startsAt} onClick={() => setSlot(item.startsAt)} className={"rounded-lg border px-2 py-2 text-sm font-semibold " + (slot === item.startsAt ? "border-[#171717] bg-[#171717] text-white" : "border-stone-200 text-stone-700 hover:border-[#C6A15B]")}>{formatTime(item.startsAt)}</button>)}</div>}
            {editor.appointment && <p className="mt-2 text-[11px] text-stone-500">Para remarcar, escolha uma nova data e horário livre. O horário atual pode não aparecer na lista.</p>}
          </div>
          <label className="block text-sm font-medium text-stone-700">Observações
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={1000} className="mt-1.5 w-full rounded-lg border border-stone-200 p-2.5 text-sm" />
          </label>
        </div>
        {formError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{formError}</p>}
        <footer className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          {editor.appointment ? <button onClick={() => void cancelAppointment()} disabled={saving || editor.appointment.status === "CANCELLED" || editor.appointment.status === "COMPLETED"} className="rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 disabled:opacity-40">Cancelar agendamento</button> : <span />}
          <div className="flex gap-2"><button onClick={() => setEditor(null)} className="flex-1 rounded-lg border border-stone-200 px-4 py-2.5 text-sm">Fechar</button><button onClick={() => void saveAppointment()} disabled={saving || !slot} className="flex-1 rounded-lg bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{saving ? "Salvando..." : editor.appointment ? "Salvar alterações" : "Criar agendamento"}</button></div>
        </footer>
      </section>
    </div>}
  </div>;
}

function customerResponseOk(response: Response, data: { error?: string }) {
  return response.ok && !data.error;
}
