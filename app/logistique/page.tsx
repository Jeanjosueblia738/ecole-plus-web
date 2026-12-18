'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Warehouse } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { logisticsApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';
import { canAccessPath } from '@/lib/rbac';

type Tab = 'achats' | 'stocks' | 'demandes' | 'patrimoine' | 'maintenance' | 'flotte' | 'cantine';

const TABS: { id: Tab; label: string; roles: string[] }[] = [
  { id: 'achats', label: 'Achats', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT'] },
  { id: 'stocks', label: 'Stocks', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY'] },
  { id: 'demandes', label: 'Demandes', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY', 'TEACHER', 'SURVEILLANT', 'EDUCATOR'] },
  { id: 'patrimoine', label: 'Patrimoine', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY', 'RH'] },
  { id: 'maintenance', label: 'Maintenance', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY', 'SURVEILLANT', 'EDUCATOR'] },
  { id: 'flotte', label: 'Flotte', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY'] },
  { id: 'cantine', label: 'Cantine', roles: ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT', 'SECRETARY'] },
];

const canApprove = (role: string) => ['ADMIN', 'FOUNDER', 'DIRECTOR'].includes(role);
const canReceive = (role: string) => ['ADMIN', 'FOUNDER', 'ACCOUNTANT'].includes(role);
const canMoveStock = (role: string) => ['ADMIN', 'FOUNDER', 'ACCOUNTANT', 'SECRETARY'].includes(role);
const canCreatePurchase = (role: string) => ['ADMIN', 'FOUNDER', 'ACCOUNTANT'].includes(role);
const canTreatRequest = (role: string) => ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT'].includes(role);
const canCloseTicket = (role: string) => ['ADMIN', 'FOUNDER'].includes(role);

const STATUS: Record<string, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'À valider',
  APPROVED: 'Validé',
  REJECTED: 'Rejeté',
  RECEIVED: 'Réceptionné',
  OPEN: 'Ouverte',
  FULFILLED: 'Servie',
  CLOSED: 'Clôturé',
  IN_PROGRESS: 'En cours',
};

type PurchaseLine = { label: string; qty: string; cost: string };

export default function LogistiquePage() {
  const router = useRouter();
  const role = authStorage.getUser()?.role || '';
  const tabs = useMemo(() => TABS.filter((t) => t.roles.includes(role)), [role]);
  const [tab, setTab] = useState<Tab>('stocks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');
  const [moveQty, setMoveQty] = useState('1');
  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<PurchaseLine[]>([{ label: '', qty: '1', cost: '' }]);

  const load = async (current: Tab) => {
    setLoading(true);
    setError('');
    try {
      const ov = await logisticsApi.overview();
      setOverview(ov.data);
      if (current === 'achats' && canCreatePurchase(role)) {
        try {
          const sup = await logisticsApi.suppliers();
          setSuppliers(Array.isArray(sup.data) ? sup.data : []);
        } catch {
          setSuppliers([]);
        }
      }
      const map = {
        achats: logisticsApi.purchases,
        stocks: logisticsApi.stock,
        demandes: logisticsApi.requests,
        patrimoine: logisticsApi.assets,
        maintenance: logisticsApi.maintenance,
        flotte: logisticsApi.fleet,
        cantine: logisticsApi.canteen,
      } as const;
      const res = await map[current]();
      const list = Array.isArray(res.data) ? res.data : [];
      if (current === 'stocks') {
        list.sort((a: any, b: any) => {
          const low = (row: any) => Number(row.minQty) > 0 && Number(row.qty) <= Number(row.minQty);
          return Number(low(b)) - Number(low(a));
        });
      }
      setRows(list);
    } catch (e: any) {
      setRows([]);
      setError(e?.response?.data?.message || 'Chargement impossible');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authStorage.isLoggedIn()) {
      router.push('/login');
      return;
    }
    if (!canAccessPath(role, '/logistique')) {
      router.push('/dashboard');
      return;
    }
    const first = tabs[0]?.id || 'stocks';
    setTab(first);
    load(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, role]);

  const act = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
      await load(tab);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Action refusée');
    }
  };

  const submitSimple = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await act(async () => {
      if (tab === 'stocks') {
        await logisticsApi.createStock({ name: name.trim(), minQty: parseInt(extra, 10) || 0 });
      } else if (tab === 'demandes') {
        await logisticsApi.createRequest({ title: name.trim(), note: extra });
      } else if (tab === 'patrimoine') {
        await logisticsApi.createAsset({ name: name.trim(), location: extra });
      } else if (tab === 'maintenance') {
        await logisticsApi.createTicket({ title: name.trim(), note: extra });
      } else if (tab === 'flotte') {
        await logisticsApi.createFleet({ kind: 'FUEL', note: name.trim(), amountXof: parseInt(extra, 10) || 0 });
      } else {
        await logisticsApi.createIngredient({ name: name.trim(), minQty: parseInt(extra, 10) || 0 });
      }
      setName('');
      setExtra('');
    });
  };

  const submitPurchase = async (e: FormEvent) => {
    e.preventDefault();
    const payload = lines
      .map((l) => ({
        label: l.label.trim(),
        qty: parseInt(l.qty, 10) || 0,
        unitCostXof: parseInt(l.cost, 10) || 0,
      }))
      .filter((l) => l.label && l.qty >= 1);
    if (!payload.length) {
      setError('Ajoutez au moins une ligne avec une quantité.');
      return;
    }
    await act(async () => {
      await logisticsApi.createPurchase({
        supplierId: supplierId || undefined,
        note: note.trim() || undefined,
        lines: payload,
      });
      setSupplierId('');
      setNote('');
      setLines([{ label: '', qty: '1', cost: '' }]);
    });
  };

  const qtyOf = () => {
    const n = parseInt(moveQty, 10);
    return Number.isFinite(n) && n >= 1 ? n : 0;
  };

  const labelOf = (row: any) => {
    if (Array.isArray(row.lines) && row.lines.length) {
      const first = row.lines[0].label;
      return row.lines.length > 1 ? `${first} (+${row.lines.length - 1})` : first;
    }
    return row.name || row.title || row.kind || '—';
  };

  const lowStock = (row: any) =>
    tab === 'stocks' && Number(row.minQty) > 0 && Number(row.qty) <= Number(row.minQty);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header title="Logistique" subtitle="Achats, stocks, patrimoine, maintenance, flotte et cantine" />
        <main className="flex-1 p-6 space-y-6 max-w-5xl">
          {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Articles', overview?.items],
              ['Sous le seuil', overview?.lowStock],
              ['Demandes ouvertes', overview?.openRequests],
              ['Tickets ouverts', overview?.openTickets],
            ].map(([label, value]) => (
              <div key={String(label)} className="bg-white border border-gray-100 rounded-xl p-4">
                <Warehouse className="w-4 h-4 text-brand mb-2" />
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-xl font-semibold">{value ?? '—'}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); load(t.id); }}
                className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === t.id ? 'bg-brand text-white' : 'bg-white border border-gray-200 text-gray-600'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'achats' && canCreatePurchase(role) && (
            <form onSubmit={submitPurchase} className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="border rounded-lg px-3 py-2 text-sm min-w-52"
                >
                  <option value="">Fournisseur (optionnel)</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note du bon"
                  className="flex-1 border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              {lines.map((line, i) => (
                <div key={i} className="flex flex-wrap gap-2">
                  <input
                    value={line.label}
                    onChange={(e) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, label: e.target.value } : l))}
                    placeholder="Article"
                    className="flex-1 min-w-40 border rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    value={line.qty}
                    onChange={(e) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, qty: e.target.value } : l))}
                    placeholder="Qté"
                    inputMode="numeric"
                    className="w-24 border rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    value={line.cost}
                    onChange={(e) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, cost: e.target.value } : l))}
                    placeholder="Prix unitaire"
                    inputMode="numeric"
                    className="w-36 border rounded-lg px-3 py-2 text-sm"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className="px-3 py-2 text-sm text-red-600"
                      onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      Retirer
                    </button>
                  )}
                </div>
              ))}
              <div className="flex gap-2">
                <button
                  type="button"
                  className="px-3 py-2 rounded-lg border text-sm"
                  onClick={() => setLines((prev) => [...prev, { label: '', qty: '1', cost: '' }])}
                >
                  Ajouter une ligne
                </button>
                <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm">Créer le bon</button>
              </div>
            </form>
          )}

          {tab !== 'achats' && (tab !== 'stocks' || canMoveStock(role)) && (
            <form onSubmit={submitSimple} className="bg-white border border-gray-100 rounded-xl p-4 flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Libellé" className="flex-1 border rounded-lg px-3 py-2 text-sm" />
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder={tab === 'stocks' || tab === 'cantine' ? 'Seuil d’alerte' : 'Montant ou note'}
                className="w-48 border rounded-lg px-3 py-2 text-sm"
              />
              <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm">Ajouter</button>
            </form>
          )}

          {(tab === 'stocks' || tab === 'cantine') && canMoveStock(role) && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>Quantité du mouvement</span>
              <input
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                inputMode="numeric"
                className="w-20 border rounded-lg px-3 py-1.5"
              />
            </div>
          )}

          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand" /></div>
          ) : (
            <div className="bg-white border border-gray-100 rounded-xl divide-y">
              {rows.length === 0 && <p className="p-4 text-sm text-gray-500">Aucune ligne.</p>}
              {rows.map((row) => (
                <div key={row.id} className={`p-4 text-sm flex flex-wrap items-center justify-between gap-3 ${lowStock(row) ? 'bg-amber-50' : ''}`}>
                  <div>
                    <p className="font-medium flex items-center gap-2">
                      {labelOf(row)}
                      {lowStock(row) && (
                        <span className="text-xs font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">Sous le seuil</span>
                      )}
                    </p>
                    {lowStock(row) && row.suggestion && (
                      <p className="text-xs text-amber-800 mt-1">
                        Bon proposé : {row.suggestion.recommendedQty} unité(s)
                        {row.suggestion.supplierName ? ` chez ${row.suggestion.supplierName}` : ' (aucun fournisseur habituel)'}
                      </p>
                    )}
                    <p className="text-gray-500">
                      {row.status ? `${STATUS[row.status] || row.status} · ` : ''}
                      {row.supplier?.name ? `${row.supplier.name} · ` : ''}
                      {row.qty != null ? `qté ${row.qty}${row.minQty != null ? ` · seuil ${row.minQty}` : ''} · ` : ''}
                      {row.totalXof != null ? `${Number(row.totalXof).toLocaleString('fr-FR')} F · ` : ''}
                      {row.amountXof != null ? `${Number(row.amountXof).toLocaleString('fr-FR')} F · ` : ''}
                      {Array.isArray(row.lines) ? row.lines.map((l: any) => `${l.qty} × ${l.label}`).join(', ') : ''}
                      {row.holderName || row.location || ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tab === 'achats' && (
                      <Link href={`/logistique/bon/${row.id}`} className="px-3 py-1 rounded-lg border text-sm">Imprimer</Link>
                    )}
                    {tab === 'achats' && row.status === 'SUBMITTED' && canApprove(role) && (
                      <>
                        <button type="button" className="px-3 py-1 rounded-lg bg-emerald-600 text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'APPROVED'))}>Valider</button>
                        <button type="button" className="px-3 py-1 rounded-lg bg-red-600 text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'REJECTED'))}>Rejeter</button>
                      </>
                    )}
                    {tab === 'achats' && row.status === 'APPROVED' && canReceive(role) && (
                      <button type="button" className="px-3 py-1 rounded-lg bg-brand text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'RECEIVED'))}>Réceptionner</button>
                    )}
                    {tab === 'stocks' && lowStock(row) && canCreatePurchase(role) && (
                      <button
                        type="button"
                        className="px-3 py-1 rounded-lg bg-amber-600 text-white"
                        onClick={() => act(async () => {
                          await logisticsApi.createPurchase({
                            supplierId: row.suggestion?.supplierId || undefined,
                            note: 'Proposition automatique — stock sous le seuil',
                            lines: [{
                              label: row.name,
                              qty: row.suggestion?.recommendedQty || Math.max(1, Number(row.minQty) * 2 - Number(row.qty)),
                              unitCostXof: Number(row.unitCostXof) || 0,
                            }],
                          });
                          setTab('achats');
                        })}
                      >
                        Créer le bon proposé
                      </button>
                    )}
                    {tab === 'stocks' && canMoveStock(role) && (
                      <>
                        <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { const q = qtyOf(); if (!q) { setError('Indiquez une quantité.'); return; } act(() => logisticsApi.moveStock(row.id, { type: 'IN', qty: q })); }}>Entrée</button>
                        <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { const q = qtyOf(); if (!q) { setError('Indiquez une quantité.'); return; } act(() => logisticsApi.moveStock(row.id, { type: 'OUT', qty: q })); }}>Sortie</button>
                      </>
                    )}
                    {tab === 'demandes' && row.status === 'OPEN' && canTreatRequest(role) && (
                      <>
                        <button type="button" className="px-3 py-1 rounded-lg bg-emerald-600 text-white" onClick={() => act(() => logisticsApi.setRequest(row.id, 'APPROVED'))}>Accepter</button>
                        <button type="button" className="px-3 py-1 rounded-lg bg-red-600 text-white" onClick={() => act(() => logisticsApi.setRequest(row.id, 'REJECTED'))}>Refuser</button>
                      </>
                    )}
                    {tab === 'demandes' && row.status === 'APPROVED' && canTreatRequest(role) && (
                      <button type="button" className="px-3 py-1 rounded-lg bg-brand text-white" onClick={() => act(() => logisticsApi.setRequest(row.id, 'FULFILLED'))}>Servie</button>
                    )}
                    {tab === 'maintenance' && row.status !== 'CLOSED' && canCloseTicket(role) && (
                      <button type="button" className="px-3 py-1 rounded-lg bg-brand text-white" onClick={() => act(() => logisticsApi.closeTicket(row.id, {}))}>Clôturer</button>
                    )}
                    {tab === 'cantine' && canMoveStock(role) && (
                      <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { const q = qtyOf(); if (!q) { setError('Indiquez une quantité.'); return; } act(() => logisticsApi.useIngredient(row.id, { qty: q })); }}>Sortie</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
