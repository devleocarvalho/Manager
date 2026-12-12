import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  doc,
  updateDoc,
  deleteDoc,
  getDocs,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { Customer, CustomerFavoriteItem, CustomerSegment } from "../domain/types";

const COLLECTION_NAME = "customers";

const daysAgoIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

const birthdayInDays = (daysFromNow: number, birthYear = 1990) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${birthYear}-${mm}-${dd}`;
};

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: "demo-cust-1",
    tenant_id: "demo",
    name: "Mariana Silva",
    phone: "+351 912 345 678",
    email: "mariana.silva@email.pt",
    birthday: birthdayInDays(0, 1992), // Faz anos hoje!
    totalSpent: 842.5,
    visitCount: 14,
    averageTicket: 60.18,
    lastVisitAt: daysAgoIso(4),
    firstVisitAt: daysAgoIso(180),
    favoriteItems: [
      { name: "Polvo à Lagareiro", quantity: 11, totalSpent: 286.0 },
      { name: "Vinho Verde Alvarinho", quantity: 9, totalSpent: 198.0 },
      { name: "Pastel de Nata Artesanal", quantity: 12, totalSpent: 42.0 },
    ],
    preferences: "Mesa na esplanada, gosta de vinho branco bem fresco.",
    tags: ["VIP", "Vinho"],
    notes: "Sempre traz amigos aos sábados.",
    createdAt: daysAgoIso(180),
    updatedAt: daysAgoIso(4),
  },
  {
    id: "demo-cust-2",
    tenant_id: "demo",
    name: "João Pedro Costa",
    phone: "+351 934 567 890",
    email: "jp.costa@empresa.pt",
    birthday: birthdayInDays(5, 1985),
    totalSpent: 510.0,
    visitCount: 9,
    averageTicket: 56.67,
    lastVisitAt: daysAgoIso(12),
    firstVisitAt: daysAgoIso(140),
    favoriteItems: [
      { name: "Bife à Portuguesa", quantity: 8, totalSpent: 192.0 },
      { name: "Cerveja Artesanal IPA", quantity: 14, totalSpent: 84.0 },
      { name: "Mousse de Chocolate", quantity: 5, totalSpent: 27.5 },
    ],
    preferences: "Ponto da carne mal passado. Sem cebola na salada.",
    tags: ["Frequente", "Almoço Executivo"],
    createdAt: daysAgoIso(140),
    updatedAt: daysAgoIso(12),
  },
  {
    id: "demo-cust-3",
    tenant_id: "demo",
    name: "Beatriz Almeida",
    phone: "+351 961 223 344",
    email: "beatriz.a@gmail.com",
    birthday: "1995-07-22",
    totalSpent: 395.0,
    visitCount: 6,
    averageTicket: 65.83,
    lastVisitAt: daysAgoIso(47), // Sumida!
    firstVisitAt: daysAgoIso(210),
    favoriteItems: [
      { name: "Risotto de Cogumelos", quantity: 6, totalSpent: 126.0 },
      { name: "Burrata com Tomate Confit", quantity: 5, totalSpent: 65.0 },
      { name: "Gin Tónico Botânico", quantity: 7, totalSpent: 77.0 },
    ],
    preferences: "Vegetariana. Prefere mesas mais reservadas.",
    tags: ["Vegetariana", "Sumido"],
    notes: "Costumava vir quinzenalmente.",
    createdAt: daysAgoIso(210),
    updatedAt: daysAgoIso(47),
  },
  {
    id: "demo-cust-4",
    tenant_id: "demo",
    name: "Ricardo Ferreira",
    phone: "+351 918 776 655",
    birthday: "1980-11-03",
    totalSpent: 1240.0,
    visitCount: 19,
    averageTicket: 65.26,
    lastVisitAt: daysAgoIso(36), // Sumido VIP
    firstVisitAt: daysAgoIso(300),
    favoriteItems: [
      { name: "Bacalhau à Brás", quantity: 15, totalSpent: 315.0 },
      { name: "Douro Tinto Reserva", quantity: 10, totalSpent: 320.0 },
    ],
    preferences: "Alergia a frutos secos. Gosta de ser atendido no salão principal.",
    tags: ["VIP", "Alergia"],
    createdAt: daysAgoIso(300),
    updatedAt: daysAgoIso(36),
  },
  {
    id: "demo-cust-5",
    tenant_id: "demo",
    name: "Sofia Mendes",
    phone: "+351 925 441 122",
    email: "sofia.mendes@studio.pt",
    birthday: birthdayInDays(11, 1998),
    totalSpent: 78.5,
    visitCount: 2,
    averageTicket: 39.25,
    lastVisitAt: daysAgoIso(3),
    firstVisitAt: daysAgoIso(18),
    favoriteItems: [
      { name: "Salada César com Frango", quantity: 2, totalSpent: 31.0 },
      { name: "Limonada de Frutos Vermelhos", quantity: 2, totalSpent: 9.0 },
    ],
    preferences: "Sem glúten quando possível.",
    tags: ["Novo"],
    createdAt: daysAgoIso(18),
    updatedAt: daysAgoIso(3),
  },
];

export function getDaysSinceLastVisit(lastVisitAt?: string): number | null {
  if (!lastVisitAt) return null;
  const last = new Date(lastVisitAt).getTime();
  if (Number.isNaN(last)) return null;
  const diffMs = Date.now() - last;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function isBirthdayToday(birthday?: string): boolean {
  if (!birthday) return false;
  const parts = birthday.split("-");
  if (parts.length < 3) return false;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const now = new Date();
  return now.getMonth() + 1 === month && now.getDate() === day;
}

export function isBirthdaySoon(birthday?: string, daysWindow = 14): boolean {
  if (!birthday) return false;
  const parts = birthday.split("-");
  if (parts.length < 3) return false;
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(month) || Number.isNaN(day)) return false;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(now.getFullYear(), month, day);
  if (nextBday < today) {
    nextBday = new Date(now.getFullYear() + 1, month, day);
  }
  const diffDays = Math.round((nextBday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= daysWindow;
}

export function getCustomerSegment(customer: Customer): CustomerSegment {
  const days = getDaysSinceLastVisit(customer.lastVisitAt);
  if (days !== null && days > 30 && customer.visitCount >= 2) {
    return "sumido";
  }
  if (customer.visitCount >= 10 || customer.totalSpent >= 500) {
    return "vip";
  }
  if (customer.visitCount >= 4) {
    return "frequente";
  }
  if (customer.visitCount <= 2) {
    return "novo";
  }
  return "regular";
}

export const crmService = {
  subscribeCustomers(tenantId: string, callback: (customers: Customer[]) => void) {
    if (!tenantId || tenantId === "demo") {
      callback(DEMO_CUSTOMERS);
      return () => {};
    }

    const q = query(collection(db, COLLECTION_NAME), where("tenant_id", "==", tenantId));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Customer[];
        list.sort((a, b) => b.totalSpent - a.totalSpent);
        callback(list);
      },
      (error) => {
        console.error("Erro ao assinar clientes CRM:", error);
        callback([]);
      }
    );
  },

  async createCustomer(
    tenantId: string,
    data: Omit<
      Customer,
      "id" | "tenant_id" | "totalSpent" | "visitCount" | "averageTicket" | "favoriteItems" | "createdAt" | "updatedAt"
    > & {
      totalSpent?: number;
      visitCount?: number;
      favoriteItems?: CustomerFavoriteItem[];
    }
  ) {
    const now = new Date().toISOString();
    const visitCount = data.visitCount ?? 0;
    const totalSpent = data.totalSpent ?? 0;
    const averageTicket = visitCount > 0 ? totalSpent / visitCount : 0;

    const payload = {
      tenant_id: tenantId,
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: data.email?.trim() || "",
      birthday: data.birthday || "",
      preferences: data.preferences?.trim() || "",
      notes: data.notes?.trim() || "",
      tags: data.tags || [],
      totalSpent,
      visitCount,
      averageTicket,
      lastVisitAt: data.lastVisitAt || (visitCount > 0 ? now : ""),
      firstVisitAt: data.firstVisitAt || (visitCount > 0 ? now : ""),
      favoriteItems: data.favoriteItems || [],
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
    return docRef.id;
  },

  async updateCustomer(customerId: string, data: Partial<Customer>) {
    const docRef = doc(db, COLLECTION_NAME, customerId);
    await updateDoc(docRef, {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteCustomer(customerId: string) {
    await deleteDoc(doc(db, COLLECTION_NAME, customerId));
  },

  async recordVisit(
    tenantId: string,
    customerId: string,
    amount: number,
    items: { name: string; quantity: number; price: number }[] = []
  ) {
    const q = query(collection(db, COLLECTION_NAME), where("tenant_id", "==", tenantId));
    const snap = await getDocs(q);
    const existingDoc = snap.docs.find((d) => d.id === customerId);
    if (!existingDoc) return;

    const current = existingDoc.data() as Customer;
    const now = new Date().toISOString();
    const newVisitCount = (current.visitCount || 0) + 1;
    const newTotalSpent = (current.totalSpent || 0) + amount;
    const newAverageTicket = newTotalSpent / newVisitCount;

    const favMap = new Map<string, CustomerFavoriteItem>();
    for (const item of current.favoriteItems || []) {
      favMap.set(item.name.toLowerCase(), { ...item });
    }
    for (const item of items) {
      const key = item.name.toLowerCase();
      const prev = favMap.get(key);
      if (prev) {
        prev.quantity += item.quantity;
        prev.totalSpent += item.price * item.quantity;
      } else {
        favMap.set(key, {
          name: item.name,
          quantity: item.quantity,
          totalSpent: item.price * item.quantity,
        });
      }
    }

    const updatedFavorites = Array.from(favMap.values()).sort((a, b) => b.quantity - a.quantity);

    await updateDoc(doc(db, COLLECTION_NAME, customerId), {
      visitCount: newVisitCount,
      totalSpent: newTotalSpent,
      averageTicket: newAverageTicket,
      lastVisitAt: now,
      firstVisitAt: current.firstVisitAt || now,
      favoriteItems: updatedFavorites,
      updatedAt: now,
    });
  },
};
