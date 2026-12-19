'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Printer } from 'lucide-react';
import { logisticsApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';
import { canAccessPath } from '@/lib/rbac';

const STATUS: Record<string, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'À valider',
  APPROVED: 'Validé',
  REJECTED: 'Rejeté',
  RECEIVED: 'Réceptionné',
};

export default function PurchasePrintPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState('');
  const tenant = authStorage.getTenant();

  useEffect(() => {
    if (!authStorage.isLoggedIn()) {
      router.push('/login');
      return;
    }
    if (!canAccessPath(authStorage.getUser()?.role, '/logistique')) {
      router.push('/dashboard');
      return;
    }
    logisticsApi.purchases()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        const found = list.find((row: any) => row.id === params.id);
        if (!found) setError('Bon introuvable.');
        else setOrder(found);
      })
      .catch((e) => setError(e?.response?.data?.message || 'Chargement impossible'));
  }, [params.id, router]);

  const lines = Array.isArray(order?.lines) ? order.lines : [];
  const ref = order ? `BC-${String(order.id).slice(0, 8).toUpperCase()}` : '';

  return (
    <div className="min-h-screen bg-gray-100 p-6 print:bg-white print:p-0">
      <div className="max-w-3xl mx-auto print:max-w-none">
        <div className="flex justify-between items-center mb-4 print:hidden">
          <Link href="/logistique" className="text-sm text-brand">Retour logistique</Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand text-white text-sm"
          >
            <Printer className="w-4 h-4" /> Imprimer
          </button>
        </div>
        {error && <p className="bg-red-50 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</p>}
        {!order && !error && (
          <div className="py-16 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand" /></div>
        )}
        {order && (
          <article className="bg-white rounded-xl p-8 shadow-sm print:shadow-none print:rounded-none">
            <header className="flex justify-between gap-6 border-b pb-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">{tenant?.docHeaderLine || 'ECOLE+'}</p>
                <h1 className="text-xl font-semibold">{tenant?.name || 'Établissement'}</h1>
                <p className="text-sm text-gray-600">{[tenant?.address, tenant?.city].filter(Boolean).join(' · ')}</p>
                <p className="text-sm text-gray-600">{tenant?.code}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold">Bon de commande</p>
                <p className="text-sm">{ref}</p>
                <p className="text-sm text-gray-600">{new Date(order.createdAt).toLocaleDateString('fr-FR')}</p>
                <p className="text-sm mt-1">{STATUS[order.status] || order.status}</p>
              </div>
            </header>
            <p className="mt-4 text-sm">
              Fournisseur : <span className="font-medium">{order.supplier?.name || 'Non renseigné'}</span>
            </p>
            {order.note && <p className="text-sm text-gray-600 mt-1">Note : {order.note}</p>}
            <table className="w-full mt-6 text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="py-2 font-medium">Article</th>
                  <th className="py-2 font-medium text-right">Qté</th>
                  <th className="py-2 font-medium text-right">Prix unitaire</th>
                  <th className="py-2 font-medium text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line: any) => (
                  <tr key={line.id} className="border-b">
                    <td className="py-2">{line.label}</td>
                    <td className="py-2 text-right">{line.qty}</td>
                    <td className="py-2 text-right">{Number(line.unitCostXof).toLocaleString('fr-FR')} F</td>
                    <td className="py-2 text-right">{Number(line.qty * line.unitCostXof).toLocaleString('fr-FR')} F</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="py-3 text-right font-medium">Total</td>
                  <td className="py-3 text-right font-semibold">{Number(order.totalXof).toLocaleString('fr-FR')} F</td>
                </tr>
              </tfoot>
            </table>
            <div className="grid grid-cols-3 gap-6 mt-16 text-sm text-center">
              <div>
                <p className="border-t pt-2">Demandeur</p>
              </div>
              <div>
                <p className="border-t pt-2">Direction</p>
              </div>
              <div>
                <p className="border-t pt-2">Réception</p>
              </div>
            </div>
            {tenant?.docFooterLine && <p className="mt-10 text-xs text-gray-500 text-center">{tenant.docFooterLine}</p>}
          </article>
        )}
      </div>
    </div>
  );
}
