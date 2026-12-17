'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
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
const canTreatRequest = (role: string) => ['ADMIN', 'FOUNDER', 'DIRECTOR', 'ACCOUNTANT'].includes(role);
const canCloseTicket = (role: string) => ['ADMIN', 'FOUNDER'].includes(role);

export default function LogistiquePage() {
  const router = useRouter();
  const role = authStorage.getUser()?.role || '';
  const tabs = useMemo(() => TABS.filter((t) => t.roles.includes(role)), [role]);
  const [tab, setTab] = useState<Tab>('stocks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');

  const load = async (current: Tab) => {
    setLoading(true);
    setError('');
    try {
      const ov = await logisticsApi.overview();
      setOverview(ov.data);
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
      setRows(Array.isArray(res.data) ? res.data : []);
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

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await act(async () => {
      if (tab === 'achats') {
        await logisticsApi.createPurchase({
          lines: [{ label: name.trim(), qty: 1, unitCostXof: parseInt(extra, 10) || 0 }],
        });
      } else if (tab === 'stocks') {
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

  const labelOf = (row: any) =>
    row.name || row.title || row.lines?.[0]?.label || row.kind || '—';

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
              ['Stock bas', overview?.lowStock],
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
          <form onSubmit={submit} className="bg-white border border-gray-100 rounded-xl p-4 flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Libellé" className="flex-1 border rounded-lg px-3 py-2 text-sm" />
            <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Montant, seuil ou note" className="w-48 border rounded-lg px-3 py-2 text-sm" />
            <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm">Ajouter</button>
          </form>
          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand" /></div>
          ) : (
            <div className="bg-white border border-gray-100 rounded-xl divide-y">
              {rows.length === 0 && <p className="p-4 text-sm text-gray-500">Aucune ligne.</p>}
              {rows.map((row) => (
                <div key={row.id} className="p-4 text-sm flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{labelOf(row)}</p>
                    <p className="text-gray-500">
                      {row.status ? `${row.status} · ` : ''}
                      {row.qty != null ? `qté ${row.qty}${row.minQty != null ? ` / seuil ${row.minQty}` : ''} · ` : ''}
                      {row.totalXof != null ? `${row.totalXof} F · ` : ''}
                      {row.amountXof != null ? `${row.amountXof} F · ` : ''}
                      {row.holderName || row.location || ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tab === 'achats' && row.status === 'SUBMITTED' && canApprove(role) && (
                      <>
                        <button type="button" className="px-3 py-1 rounded-lg bg-emerald-600 text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'APPROVED'))}>Valider</button>
                        <button type="button" className="px-3 py-1 rounded-lg bg-red-600 text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'REJECTED'))}>Rejeter</button>
                      </>
                    )}
                    {tab === 'achats' && row.status === 'APPROVED' && canReceive(role) && (
                      <button type="button" className="px-3 py-1 rounded-lg bg-brand text-white" onClick={() => act(() => logisticsApi.setPurchase(row.id, 'RECEIVED'))}>Réceptionner</button>
                    )}
                    {tab === 'stocks' && canMoveStock(role) && (
                      <>
                        <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => act(() => logisticsApi.moveStock(row.id, { type: 'IN', qty: 1 }))}>Entrée +1</button>
                        <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => act(() => logisticsApi.moveStock(row.id, { type: 'OUT', qty: 1 }))}>Sortie −1</button>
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
                      <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => act(() => logisticsApi.useIngredient(row.id, { qty: 1 }))}>Sortie −1</button>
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
