"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  Plus,
  Cake,
  Clock,
  Utensils,
  Wallet,
  Crown,
  AlertTriangle,
  MessageCircle,
  X,
  Edit3,
  Trash2,
  Heart,
  Calendar,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { formatCurrency } from "../../lib/currency";
import { Customer, CustomerSegment } from "../../domain/types";
import {
  crmService,
  DEMO_CUSTOMERS,
  getCustomerSegment,
  getDaysSinceLastVisit,
  isBirthdaySoon,
  isBirthdayToday,
} from "../../services/crmService";

type FilterTab = "todos" | "vip" | "frequente" | "sumido" | "aniversariantes" | "novo";

const SEGMENT_CONFIG: Record<
  CustomerSegment,
  { label: string; bg: string; text: string; border: string }
> = {
  vip: {
    label: "VIP",
    bg: "bg-amber-500/15",
    text: "text-amber-600 dark:text-amber-400",
    border: "border-amber-500/30",
  },
  frequente: {
    label: "Frequente",
    bg: "bg-emerald-500/15",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500/30",
  },
  sumido: {
    label: "Sumido",
    bg: "bg-rose-500/15",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-500/30",
  },
  novo: {
    label: "Novo",
    bg: "bg-sky-500/15",
    text: "text-sky-600 dark:text-sky-400",
    border: "border-sky-500/30",
  },
  regular: {
    label: "Regular",
    bg: "bg-slate-500/15",
    text: "text-slate-600 dark:text-slate-400",
    border: "border-slate-500/30",
  },
};

function formatBirthdayDisplay(birthday?: string) {
  if (!birthday) return "Não informado";
  const parts = birthday.split("-");
  if (parts.length < 3) return birthday;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function buildWhatsAppUrl(customer: Customer) {
  const cleanPhone = customer.phone.replace(/\D/g, "");
  const firstName = customer.name.split(" ")[0];
  let message = `Olá ${firstName}! Tudo bem? Aqui é do restaurante.`;

  if (isBirthdayToday(customer.birthday)) {
    message = `Parabéns, ${firstName}! Hoje é o seu dia especial e queremos comemorar consigo. Temos uma surpresa esperando por si no restaurante!`;
  } else if (getCustomerSegment(customer) === "sumido") {
    const topDish = customer.favoriteItems[0]?.name;
    message = topDish
      ? `Olá ${firstName}! Já faz um tempinho que não nos visita e estamos com saudades. O seu ${topDish} está à sua espera!`
      : `Olá ${firstName}! Já faz um tempinho que não nos visita. Que tal passar por cá esta semana?`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export default function CrmPage() {
  const { user, isDemoMode, tenantProfile } = useAuth();
  const currency = tenantProfile?.settings?.currency || "EUR";
  const tenantId = isDemoMode ? "demo" : user?.uid || "demo";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("todos");

  // Modals
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formBirthday, setFormBirthday] = useState("");
  const [formPreferences, setFormPreferences] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formTags, setFormTags] = useState("");
  const [saving, setSaving] = useState(false);

  // Quick visit log state
  const [visitAmount, setVisitAmount] = useState("");
  const [visitDish, setVisitDish] = useState("");
  const [loggingVisit, setLoggingVisit] = useState(false);

  useEffect(() => {
    const unsub = crmService.subscribeCustomers(tenantId, (data) => {
      setCustomers(data);
    });
    return () => unsub();
  }, [tenantId]);

  const stats = useMemo(() => {
    const total = customers.length;
    const vips = customers.filter((c) => {
      const seg = getCustomerSegment(c);
      return seg === "vip" || seg === "frequente";
    }).length;
    const birthdays = customers.filter((c) => isBirthdaySoon(c.birthday, 14)).length;
    const missing = customers.filter((c) => getCustomerSegment(c) === "sumido").length;
    const totalTickets = customers.reduce((acc, c) => acc + (c.averageTicket || 0), 0);
    const avgTicket = total > 0 ? totalTickets / total : 0;

    return { total, vips, birthdays, missing, avgTicket };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const seg = getCustomerSegment(c);
      if (activeTab === "vip" && seg !== "vip") return false;
      if (activeTab === "frequente" && seg !== "frequente") return false;
      if (activeTab === "sumido" && seg !== "sumido") return false;
      if (activeTab === "novo" && seg !== "novo") return false;
      if (activeTab === "aniversariantes" && !isBirthdaySoon(c.birthday, 30)) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const matchesName = c.name.toLowerCase().includes(q);
      const matchesPhone = c.phone.toLowerCase().includes(q);
      const matchesDish = c.favoriteItems.some((item) => item.name.toLowerCase().includes(q));
      const matchesPref = (c.preferences || "").toLowerCase().includes(q);
      return matchesName || matchesPhone || matchesDish || matchesPref;
    });
  }, [customers, activeTab, search]);

  const openNewModal = () => {
    setEditingCustomer(null);
    setFormName("");
    setFormPhone("");
    setFormEmail("");
    setFormBirthday("");
    setFormPreferences("");
    setFormNotes("");
    setFormTags("");
    setIsFormOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormName(customer.name);
    setFormPhone(customer.phone);
    setFormEmail(customer.email || "");
    setFormBirthday(customer.birthday || "");
    setFormPreferences(customer.preferences || "");
    setFormNotes(customer.notes || "");
    setFormTags((customer.tags || []).join(", "));
    setIsFormOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim()) return;
    setSaving(true);

    const parsedTags = formTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      if (isDemoMode || tenantId === "demo") {
        if (editingCustomer) {
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === editingCustomer.id
                ? {
                    ...c,
                    name: formName.trim(),
                    phone: formPhone.trim(),
                    email: formEmail.trim(),
                    birthday: formBirthday,
                    preferences: formPreferences.trim(),
                    notes: formNotes.trim(),
                    tags: parsedTags,
                    updatedAt: new Date().toISOString(),
                  }
                : c
            )
          );
        } else {
          const newCust: Customer = {
            id: `demo-cust-${Date.now()}`,
            tenant_id: "demo",
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim(),
            birthday: formBirthday,
            preferences: formPreferences.trim(),
            notes: formNotes.trim(),
            tags: parsedTags,
            totalSpent: 0,
            visitCount: 0,
            averageTicket: 0,
            favoriteItems: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setCustomers((prev) => [newCust, ...prev]);
        }
      } else {
        if (editingCustomer) {
          await crmService.updateCustomer(editingCustomer.id, {
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim(),
            birthday: formBirthday,
            preferences: formPreferences.trim(),
            notes: formNotes.trim(),
            tags: parsedTags,
          });
        } else {
          await crmService.createCustomer(tenantId, {
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim(),
            birthday: formBirthday,
            preferences: formPreferences.trim(),
            notes: formNotes.trim(),
            tags: parsedTags,
          });
        }
      }
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async (customer: Customer) => {
    if (!confirm(`Remover ${customer.name} do CRM?`)) return;
    if (isDemoMode || tenantId === "demo") {
      setCustomers((prev) => prev.filter((c) => c.id !== customer.id));
    } else {
      await crmService.deleteCustomer(customer.id);
    }
    setSelectedCustomer(null);
  };

  const handleLogVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amount = parseFloat(visitAmount.replace(",", "."));
    if (Number.isNaN(amount) || amount <= 0) return;

    setLoggingVisit(true);
    const items = visitDish.trim()
      ? [{ name: visitDish.trim(), quantity: 1, price: amount }]
      : [];

    try {
      if (isDemoMode || tenantId === "demo") {
        const now = new Date().toISOString();
        setCustomers((prev) =>
          prev.map((c) => {
            if (c.id !== selectedCustomer.id) return c;
            const visitCount = c.visitCount + 1;
            const totalSpent = c.totalSpent + amount;
            const favs = [...c.favoriteItems];
            if (visitDish.trim()) {
              const existing = favs.find(
                (f) => f.name.toLowerCase() === visitDish.trim().toLowerCase()
              );
              if (existing) {
                existing.quantity += 1;
                existing.totalSpent += amount;
              } else {
                favs.push({ name: visitDish.trim(), quantity: 1, totalSpent: amount });
              }
              favs.sort((a, b) => b.quantity - a.quantity);
            }
            const updated = {
              ...c,
              visitCount,
              totalSpent,
              averageTicket: totalSpent / visitCount,
              lastVisitAt: now,
              favoriteItems: favs,
              updatedAt: now,
            };
            setSelectedCustomer(updated);
            return updated;
          })
        );
      } else {
        await crmService.recordVisit(tenantId, selectedCustomer.id, amount, items);
      }
      setVisitAmount("");
      setVisitDish("");
    } finally {
      setLoggingVisit(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-24 md:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-primary/15 text-primary">
              <Users size={24} />
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">
              CRM & Clientes
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Conheça o que cada cliente mais come, quanto gasta, aniversários e quem precisa de um convite para voltar.
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/25 hover:opacity-95 transition-all"
        >
          <Plus size={18} />
          Novo Cliente
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-bold mb-1">
            <span>Total de Clientes</span>
            <Users size={16} className="text-primary" />
          </div>
          <p className="text-2xl font-black text-foreground">{stats.total}</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-bold mb-1">
            <span>VIPs & Frequentes</span>
            <Crown size={16} className="text-amber-500" />
          </div>
          <p className="text-2xl font-black text-foreground">{stats.vips}</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-bold mb-1">
            <span>Aniversariantes (14d)</span>
            <Cake size={16} className="text-pink-500" />
          </div>
          <p className="text-2xl font-black text-foreground">{stats.birthdays}</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-bold mb-1">
            <span>Sumidos (+30d)</span>
            <AlertTriangle size={16} className="text-rose-500" />
          </div>
          <p className="text-2xl font-black text-foreground">{stats.missing}</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-bold mb-1">
            <span>Ticket Médio</span>
            <Wallet size={16} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-foreground">
            {formatCurrency(stats.avgTicket, currency)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-card border border-border rounded-2xl p-3 shadow-sm">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone, prato favorito ou preferência..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { id: "todos", label: "Todos" },
              { id: "vip", label: "VIPs" },
              { id: "frequente", label: "Frequentes" },
              { id: "sumido", label: "Sumidos (+30d)" },
              { id: "aniversariantes", label: "Aniversariantes" },
              { id: "novo", label: "Novos" },
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? "bg-primary text-white shadow-sm"
                  : "bg-black/5 dark:bg-white/5 text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer List */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <Users size={40} className="mx-auto text-muted-foreground/50 mb-3" />
          <h3 className="text-lg font-black text-foreground">Nenhum cliente encontrado</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Ajuste os filtros ou cadastre um novo cliente para começar a construir seu vínculo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCustomers.map((customer) => {
            const segment = getCustomerSegment(customer);
            const segStyle = SEGMENT_CONFIG[segment];
            const daysAgo = getDaysSinceLastVisit(customer.lastVisitAt);
            const bdayToday = isBirthdayToday(customer.birthday);
            const bdaySoon = !bdayToday && isBirthdaySoon(customer.birthday, 14);
            const topDish = customer.favoriteItems[0];

            return (
              <div
                key={customer.id}
                onClick={() => setSelectedCustomer(customer)}
                className="bg-card border border-border rounded-3xl p-5 shadow-sm hover:shadow-md hover:border-primary/40 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary font-black flex items-center justify-center text-base shrink-0">
                        {customer.name
                          .split(" ")
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-black text-foreground text-base truncate">
                          {customer.name}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">{customer.phone}</p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border shrink-0 ${segStyle.bg} ${segStyle.text} ${segStyle.border}`}
                    >
                      {segStyle.label}
                    </span>
                  </div>

                  {/* Birthday Alert */}
                  {(bdayToday || bdaySoon) && (
                    <div
                      className={`mt-3 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-bold ${
                        bdayToday
                          ? "bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/30"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      <Cake size={15} />
                      <span>
                        {bdayToday
                          ? "Faz anos hoje! Envie os parabéns."
                          : `Aniversário em breve (${formatBirthdayDisplay(customer.birthday)})`}
                      </span>
                    </div>
                  )}

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                      <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                        <Wallet size={12} /> Ticket Médio
                      </span>
                      <p className="text-sm font-black text-foreground mt-0.5">
                        {formatCurrency(customer.averageTicket, currency)}
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        Total: {formatCurrency(customer.totalSpent, currency)} ({customer.visitCount}x)
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                      <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                        <Clock size={12} /> Última Visita
                      </span>
                      <p
                        className={`text-sm font-black mt-0.5 ${
                          daysAgo === null
                            ? "text-muted-foreground"
                            : daysAgo > 30
                            ? "text-rose-500"
                            : daysAgo <= 14
                            ? "text-emerald-500"
                            : "text-amber-500"
                        }`}
                      >
                        {daysAgo === null
                          ? "Sem visitas"
                          : daysAgo === 0
                          ? "Hoje"
                          : `Há ${daysAgo} dias`}
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        {customer.birthday ? `Nasc: ${formatBirthdayDisplay(customer.birthday)}` : "Sem aniversário"}
                      </span>
                    </div>
                  </div>

                  {/* Favorite Dish */}
                  <div className="mt-3 p-3 rounded-2xl bg-primary/5 border border-primary/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Utensils size={14} className="text-primary shrink-0" />
                      <span className="text-xs font-bold text-foreground truncate">
                        {topDish ? topDish.name : "Sem prato favorito registado"}
                      </span>
                    </div>
                    {topDish && (
                      <span className="text-[11px] font-black text-primary shrink-0">
                        {topDish.quantity}x
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div
                  className="pt-3 border-t border-border flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <a
                    href={buildWhatsAppUrl(customer)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 font-bold text-xs transition-colors"
                  >
                    <MessageCircle size={14} />
                    WhatsApp
                  </a>
                  <button
                    onClick={() => openEditModal(customer)}
                    className="p-2 rounded-xl bg-black/5 dark:bg-white/5 text-muted-foreground hover:text-foreground transition-colors"
                    title="Editar cliente"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary font-black flex items-center justify-center text-xl">
                  {selectedCustomer.name
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div>
                  <h2 className="text-xl font-black text-foreground">{selectedCustomer.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {selectedCustomer.phone}
                    {selectedCustomer.email ? ` • ${selectedCustomer.email}` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="p-2 rounded-full bg-black/5 dark:bg-white/5 text-muted-foreground hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5">
                <span className="text-xs font-bold text-muted-foreground">Total Gasto</span>
                <p className="text-lg font-black text-foreground mt-0.5">
                  {formatCurrency(selectedCustomer.totalSpent, currency)}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5">
                <span className="text-xs font-bold text-muted-foreground">Ticket Médio</span>
                <p className="text-lg font-black text-foreground mt-0.5">
                  {formatCurrency(selectedCustomer.averageTicket, currency)}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5">
                <span className="text-xs font-bold text-muted-foreground">Visitas</span>
                <p className="text-lg font-black text-foreground mt-0.5">
                  {selectedCustomer.visitCount}x
                </p>
              </div>
            </div>

            {/* Preferences & Birthday */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl border border-border space-y-1">
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                  <Heart size={14} className="text-rose-500" /> Preferências & Alergias
                </span>
                <p className="text-sm text-foreground">
                  {selectedCustomer.preferences || "Nenhuma preferência registada."}
                </p>
              </div>
              <div className="p-4 rounded-2xl border border-border space-y-1">
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                  <Calendar size={14} className="text-pink-500" /> Aniversário & Notas
                </span>
                <p className="text-sm text-foreground font-semibold">
                  {formatBirthdayDisplay(selectedCustomer.birthday)}
                </p>
                {selectedCustomer.notes && (
                  <p className="text-xs text-muted-foreground">{selectedCustomer.notes}</p>
                )}
              </div>
            </div>

            {/* Favorite Dishes */}
            <div>
              <h3 className="text-sm font-black text-foreground mb-2.5 flex items-center gap-2">
                <Sparkles size={16} className="text-primary" /> O que mais come
              </h3>
              {selectedCustomer.favoriteItems.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Ainda não há pratos registados para este cliente.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedCustomer.favoriteItems.slice(0, 5).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-2xl bg-black/5 dark:bg-white/5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-primary/15 text-primary text-xs font-black flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="text-sm font-bold text-foreground">{item.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-primary">{item.quantity}x</span>
                        <p className="text-[11px] text-muted-foreground">
                          {formatCurrency(item.totalSpent, currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Log Visit */}
            <form
              onSubmit={handleLogVisit}
              className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-3"
            >
              <h4 className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                <CheckCircle2 size={14} /> Registar Nova Visita / Consumo
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={visitAmount}
                  onChange={(e) => setVisitAmount(e.target.value)}
                  placeholder="Valor gasto (ex: 45.50)"
                  required
                  className="px-3 py-2 rounded-xl bg-background border border-border text-sm"
                />
                <input
                  type="text"
                  value={visitDish}
                  onChange={(e) => setVisitDish(e.target.value)}
                  placeholder="Prato principal (opcional)"
                  className="px-3 py-2 rounded-xl bg-background border border-border text-sm"
                />
                <button
                  type="submit"
                  disabled={loggingVisit}
                  className="px-4 py-2 rounded-xl bg-primary text-white font-bold text-sm hover:opacity-95 disabled:opacity-50"
                >
                  {loggingVisit ? "A guardar..." : "Registar"}
                </button>
              </div>
            </form>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                onClick={() => handleDeleteCustomer(selectedCustomer)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 size={14} /> Remover
              </button>
              <div className="flex items-center gap-2">
                <a
                  href={buildWhatsAppUrl(selectedCustomer)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white font-bold text-xs"
                >
                  <MessageCircle size={14} /> Enviar WhatsApp
                </a>
                <button
                  onClick={() => {
                    const c = selectedCustomer;
                    setSelectedCustomer(null);
                    openEditModal(c);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs"
                >
                  <Edit3 size={14} /> Editar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New / Edit Customer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCustomer}
            className="bg-card border border-border rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-foreground">
                {editingCustomer ? "Editar Cliente" : "Novo Cliente"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-2 rounded-full bg-black/5 dark:bg-white/5 text-muted-foreground"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground">Nome *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex: Mariana Silva"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground">Telemóvel / WhatsApp *</label>
                  <input
                    type="text"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+351 912 345 678"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground">Aniversário</label>
                  <input
                    type="date"
                    value={formBirthday}
                    onChange={(e) => setFormBirthday(e.target.value)}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground">Email</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="cliente@email.pt"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground">
                  Preferências / Alergias
                </label>
                <input
                  type="text"
                  value={formPreferences}
                  onChange={(e) => setFormPreferences(e.target.value)}
                  placeholder="Ex: Mesa na esplanada, sem glúten, vinho tinto..."
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground">
                  Tags (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="Ex: VIP, Vinho, Almoço Executivo"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground">Notas internas</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Observações sobre o atendimento..."
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-sm font-bold text-foreground"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/25 disabled:opacity-50"
              >
                {saving ? "A guardar..." : "Guardar Cliente"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
