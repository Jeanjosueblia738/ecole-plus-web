'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { parentApi, attendanceApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';

export default function ParentPresencesPage() {
  const router = useRouter();
  const [children, setChildren] = useState<any[]>([]);
  const [studentId, setStudentId] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rowsError, setRowsError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!authStorage.isLoggedIn() || authStorage.getUser()?.role !== 'PARENT') {
      router.push('/login');
      return;
    }
    setLoadError('');
    parentApi
      .myChildren()
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data?.children || [];
        setChildren(list);
        if (list[0]) setStudentId(list[0].id);
      })
      .catch(() => setLoadError('Impossible de charger vos enfants.'))
      .finally(() => setLoading(false));
  }, [router]);

  const loadRows = () => {
    if (!studentId) return;
    setRowsError('');
    attendanceApi
      .getByStudent(studentId)
      .then(({ data }) => {
        const list = Array.isArray(data)
          ? data
          : data?.attendances || data?.records || [];
        setRows(list);
      })
      .catch(() => {
        setRows([]);
        setRowsError('Impossible de charger les présences.');
      });
  };

  useEffect(() => {
    loadRows();
  }, [studentId]);

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-gray-900">Présences</h1>
      {loadError && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">
          {loadError}
        </div>
      )}
      <select
        value={studentId}
        onChange={(e) => setStudentId(e.target.value)}
        className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white"
      >
        {children.map((c) => (
          <option key={c.id} value={c.id}>
            {c.firstName} {c.lastName}
          </option>
        ))}
      </select>
      {rowsError && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">
          {rowsError}
        </div>
      )}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        {rowsError ? null : rows.length === 0 ? (
          <p className="p-8 text-center text-gray-400 text-sm">Aucun enregistrement</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {formError && (
              <p className="px-5 py-2 text-sm text-red-600">{formError}</p>
            )}
            {rows.slice(0, 50).map((r: any) => {
              const pending = typeof r.justification === 'string' && r.justification.startsWith('Demande parent :') && !r.isJustified;
              const canJustify = r.status === 'ABSENT' && !r.isJustified && !pending;
              return (
              <li key={r.id} className="px-5 py-3 text-sm space-y-2">
                <div className="flex justify-between gap-3">
                  <span>
                    {r.date ? new Date(r.date).toLocaleDateString('fr-FR') : '—'} · {r.subject || 'Cours'}
                  </span>
                  <span className={r.status === 'ABSENT' || r.status === 'LATE' ? 'text-amber-700 font-medium' : 'text-green-700'}>
                    {r.status}
                    {r.isJustified ? ' (justifié)' : pending ? ' (en attente)' : ''}
                  </span>
                </div>
                {pending && <p className="text-xs text-gray-500">{r.justification}</p>}
                {canJustify && (
                  <form
                    className="flex gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const text = (drafts[r.id] || '').trim();
                      if (text.length < 5) {
                        setFormError('Indiquez le motif (5 caractères minimum).');
                        return;
                      }
                      setBusyId(r.id);
                      setFormError('');
                      try {
                        await attendanceApi.requestJustification(r.id, text);
                        setDrafts((prev) => ({ ...prev, [r.id]: '' }));
                        loadRows();
                      } catch (err: any) {
                        setFormError(err?.response?.data?.message || 'Justification impossible');
                      } finally {
                        setBusyId('');
                      }
                    }}
                  >
                    <input
                      value={drafts[r.id] || ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      placeholder="Motif (maladie, rendez-vous…)"
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm"
                    />
                    <button disabled={busyId === r.id} className="px-3 py-1.5 rounded-lg bg-brand text-white text-xs">
                      Justifier
                    </button>
                  </form>
                )}
              </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
