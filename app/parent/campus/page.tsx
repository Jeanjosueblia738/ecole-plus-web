'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { campusApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';

export default function ParentCampusPage() {
  const router = useRouter();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authStorage.isLoggedIn() || String(authStorage.getUser()?.role || '').toUpperCase() !== 'PARENT') {
      router.push('/login');
      return;
    }
    campusApi
      .family()
      .then(({ data }) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setError('Impossible de charger le campus.'))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-gray-900">Campus</h1>
      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {rows.length === 0 && !error && (
        <p className="text-sm text-gray-500">Aucun enfant lié à ce compte.</p>
      )}
      {rows.map((row) => (
        <div key={row.student.id} className="bg-white border border-gray-100 rounded-xl p-4 space-y-2 text-sm">
          <p className="font-medium">{row.student.lastName} {row.student.firstName}</p>
          <p>Transport : {row.route ? `${row.route.name} · ${Number(row.route.feeXof || 0).toLocaleString('fr-FR')} FCFA` : 'Aucun circuit'}</p>
          <p>Cantine : {row.canteen ? `${row.canteen.name} · ${Number(row.canteen.feeXof || 0).toLocaleString('fr-FR')} FCFA · ${row.canteen.mealsPerWeek} repas/sem` : 'Aucune formule'}</p>
          <p>Livres empruntés : {row.loans?.length ? row.loans.map((loan: any) => `${loan.title}${loan.late ? ' (en retard)' : ''}`).join(', ') : 'Aucun'}</p>
        </div>
      ))}
    </div>
  );
}
