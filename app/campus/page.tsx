'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bus, BookOpen, Utensils, Loader2, Plus } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { campusApi, studentsApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';
import { canAccessPath, hasRole, Role } from '@/lib/rbac';
import { currentSchoolYear } from '@/lib/school-year';

type Tab = 'library' | 'transport' | 'canteen';

/** Aligné sur campus.controller create* (OWNER + DIRECTOR + SECRETARY ; cantine + ACCOUNTANT) */
const CAMPUS_WRITE: Role[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'SECRETARY'];
const CAMPUS_CANTEEN_WRITE: Role[] = [...CAMPUS_WRITE, 'ACCOUNTANT'];
/** Prêt, retour, inscription transport : vie scolaire, pas le comptable */
const CAMPUS_OPERATE: Role[] = [...CAMPUS_WRITE, 'CENSOR', 'SURVEILLANT', 'EDUCATOR'];

export default function CampusPage() {
  const router = useRouter();
  const role = authStorage.getUser()?.role;
  const canWrite = hasRole(role, CAMPUS_WRITE);
  const canWriteCanteen = hasRole(role, CAMPUS_CANTEEN_WRITE);
  const canOperate = hasRole(role, CAMPUS_OPERATE);
  const canOperateCanteen = canOperate || hasRole(role, ['ACCOUNTANT']);
  const [tab, setTab] = useState<Tab>('library');
  const [overview, setOverview] = useState<any>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [routes, setRoutes] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [copies, setCopies] = useState('1');
  const [spot, setSpot] = useState('');
  const [routeName, setRouteName] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [driver, setDriver] = useState('');
  const [capacity, setCapacity] = useState('30');
  const [routeFee, setRouteFee] = useState('0');
  const [planName, setPlanName] = useState('');
  const [planFee, setPlanFee] = useState('15000');
  const [meals, setMeals] = useState('5');
  const [loans, setLoans] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [openId, setOpenId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [edit, setEdit] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const year = currentSchoolYear();

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [o, b, r, p, l] = await Promise.all([
        campusApi.overview(),
        campusApi.listBooks(),
        campusApi.listRoutes(),
        campusApi.listPlans(),
        campusApi.listLoans(),
      ]);
      setOverview(o.data);
      setBooks(Array.isArray(b.data) ? b.data : []);
      setRoutes(Array.isArray(r.data) ? r.data : []);
      setPlans(Array.isArray(p.data) ? p.data : []);
      setLoans(Array.isArray(l.data) ? l.data : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Chargement campus impossible');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authStorage.isLoggedIn()) {
      router.push('/login');
      return;
    }
    if (!canAccessPath(authStorage.getUser()?.role, '/campus')) {
      router.push('/dashboard');
      return;
    }
    load();
  }, [router]);

  const addBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !title.trim()) return;
    setSaving(true);
    try {
      await campusApi.createBook({
        title: title.trim(),
        author: author.trim() || undefined,
        quantity: parseInt(copies, 10) || 1,
        location: spot.trim() || undefined,
      });
      setTitle('');
      setAuthor('');
      setCopies('1');
      setSpot('');
      await load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erreur');
    } finally {
      setSaving(false);
    }
  };

  const addRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !routeName.trim()) return;
    setSaving(true);
    try {
      await campusApi.createRoute({
        name: routeName.trim(),
        vehicle: vehicle.trim() || undefined,
        driver: driver.trim() || undefined,
        capacity: parseInt(capacity, 10) || 30,
        feeXof: parseInt(routeFee, 10) || 0,
      });
      setRouteName('');
      setVehicle('');
      setDriver('');
      await load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erreur');
    } finally {
      setSaving(false);
    }
  };

  const addPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteCanteen || !planName.trim()) return;
    setSaving(true);
    try {
      await campusApi.createPlan({
        name: planName.trim(),
        feeXof: parseInt(planFee, 10) || 0,
        mealsPerWeek: parseInt(meals, 10) || 5,
      });
      setPlanName('');
      await load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erreur');
    } finally {
      setSaving(false);
    }
  };

  const ensureStudents = async () => {
    if (students.length) return;
    const { data } = await studentsApi.getAll();
    setStudents(Array.isArray(data) ? data : data?.students || []);
  };

  const showMembers = async (kind: 'route' | 'plan', id: string, refresh = false) => {
    const key = `${kind}-${id}`;
    if (!refresh && openId === key) {
      setOpenId('');
      return;
    }
    setOpenId(key);
    setStudentId('');
    try {
      await ensureStudents();
      const { data } = kind === 'route'
        ? await campusApi.assignments(id, year)
        : await campusApi.subscriptions(id, year);
      setMembers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      alert(Array.isArray(msg) ? msg.join(' ') : msg || 'Erreur');
    }
  };

  const studentName = (row: any) =>
    row.student ? `${row.student.lastName} ${row.student.firstName}` : 'Élève';

  const run = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      alert(Array.isArray(msg) ? msg.join(' ') : msg || 'Erreur');
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header
          title="Campus"
          subtitle="Bibliothèque, transport scolaire et cantine"
        />
        <main className="flex-1 p-6 space-y-6 max-w-5xl">
          {error && (
            <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Ouvrages', value: overview?.books ?? '—', icon: BookOpen },
              { label: 'Prêts ouverts', value: overview?.openLoans ?? '—', icon: BookOpen },
              { label: 'Circuits', value: overview?.routes ?? '—', icon: Bus },
              { label: 'Formules cantine', value: overview?.plans ?? '—', icon: Utensils },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white border border-gray-100 rounded-xl p-4"
              >
                <s.icon className="w-4 h-4 text-brand mb-2" />
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className="text-xl font-semibold">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {(
              [
                ['library', 'Bibliothèque'],
                ['transport', 'Transport'],
                ['canteen', 'Cantine'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-4 py-2 rounded-xl text-sm font-medium ${
                  tab === id
                    ? 'bg-brand text-white'
                    : 'bg-white border border-gray-200 text-gray-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-brand" />
            </div>
          ) : tab === 'library' ? (
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              {canWrite && (
              <form onSubmit={addBook} className="flex flex-wrap gap-2">
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de l’ouvrage" className="flex-1 min-w-40 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Auteur" className="w-36 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={copies} onChange={(e) => setCopies(e.target.value)} placeholder="Exemplaires" inputMode="numeric" className="w-28 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="Rayon" className="w-28 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <button disabled={saving} className="flex items-center gap-1 px-4 py-2.5 bg-brand text-white rounded-xl text-sm">
                  <Plus className="w-4 h-4" /> Ajouter
                </button>
              </form>
              )}
              <ul className="divide-y divide-gray-50">
                {books.map((b) => (
                  <li key={b.id} className="py-3 text-sm space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-gray-800">
                        {b.title}
                        {b.author ? <span className="text-gray-500 font-normal"> · {b.author}</span> : null}
                      </span>
                      <span className="text-gray-500">Dispo {b.available}/{b.quantity}{b.location ? ` · ${b.location}` : ''}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canOperate && (
                      <button type="button" className="px-3 py-1 rounded-lg border" onClick={async () => { setOpenId(openId === `loan-${b.id}` ? '' : `loan-${b.id}`); setStudentId(''); await ensureStudents(); }}>Prêter</button>
                      )}
                      {canWrite && (
                        <>
                          <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { setOpenId(`edit-${b.id}`); setEdit({ title: b.title, author: b.author || '', quantity: b.quantity, location: b.location || '' }); }}>Modifier</button>
                          <button type="button" className="px-3 py-1 rounded-lg border text-red-700" onClick={() => { if (window.confirm(`Retirer « ${b.title} » ?`)) run(() => campusApi.updateBook(b.id, { isActive: false }).then(load)); }}>Retirer</button>
                        </>
                      )}
                    </div>
                    {canOperate && openId === `loan-${b.id}` && (
                      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!studentId) return; run(async () => { await campusApi.loan({ itemId: b.id, studentId, dueAt: dueAt || undefined }); setOpenId(''); await load(); }); }}>
                        <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="border rounded-lg px-2 py-1">
                          <option value="">Élève</option>
                          {students.map((s) => <option key={s.id} value={s.id}>{s.lastName} {s.firstName}</option>)}
                        </select>
                        <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="border rounded-lg px-2 py-1" />
                        <button className="px-3 py-1 rounded-lg bg-brand text-white">Enregistrer le prêt</button>
                      </form>
                    )}
                    {openId === `edit-${b.id}` && (
                      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await campusApi.updateBook(b.id, { title: edit.title, author: edit.author, quantity: parseInt(edit.quantity, 10) || 1, location: edit.location }); setOpenId(''); await load(); }); }}>
                        <input value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} className="border rounded-lg px-2 py-1" />
                        <input value={edit.author || ''} onChange={(e) => setEdit({ ...edit, author: e.target.value })} placeholder="Auteur" className="border rounded-lg px-2 py-1" />
                        <input value={edit.quantity ?? ''} onChange={(e) => setEdit({ ...edit, quantity: e.target.value })} className="border rounded-lg px-2 py-1 w-20" />
                        <input value={edit.location || ''} onChange={(e) => setEdit({ ...edit, location: e.target.value })} placeholder="Rayon" className="border rounded-lg px-2 py-1" />
                        <button className="px-3 py-1 rounded-lg bg-brand text-white">Enregistrer</button>
                      </form>
                    )}
                  </li>
                ))}
                {books.length === 0 && (
                  <li className="py-8 text-center text-gray-400 text-sm">
                    Aucun ouvrage
                  </li>
                )}
              </ul>
              {loans.length > 0 && (
                <div className="border-t border-gray-100 pt-3 space-y-2">
                  <p className="text-xs font-semibold uppercase text-gray-500">Prêts ouverts</p>
                  {loans.map((loan) => {
                    const late = loan.dueAt && new Date(loan.dueAt).getTime() < Date.now();
                    return (
                      <div key={loan.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          {loan.item?.title} · {studentName(loan)}
                          {late ? <span className="text-red-700"> · en retard</span> : loan.dueAt ? ` · retour le ${new Date(loan.dueAt).toLocaleDateString('fr-FR')}` : ''}
                        </span>
                        {canOperate && (
                        <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => run(() => campusApi.returnLoan(loan.id).then(load))}>Retour</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'transport' ? (
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              {canWrite && (
              <form onSubmit={addRoute} className="flex flex-wrap gap-2">
                <input value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="Nom du circuit (ex: Riviera → École)" className="flex-1 min-w-40 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Véhicule" className="w-32 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={driver} onChange={(e) => setDriver(e.target.value)} placeholder="Chauffeur" className="w-32 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="Places" inputMode="numeric" className="w-24 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <input value={routeFee} onChange={(e) => setRouteFee(e.target.value)} placeholder="Tarif" inputMode="numeric" className="w-28 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <button disabled={saving} className="flex items-center gap-1 px-4 py-2.5 bg-brand text-white rounded-xl text-sm">
                  <Plus className="w-4 h-4" /> Circuit
                </button>
              </form>
              )}
              <ul className="divide-y divide-gray-50">
                {routes.map((r) => (
                  <li key={r.id} className="py-3 text-sm space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{r.name}</span>
                      <span className="text-gray-500">
                        {r._count?.assignments ?? 0}/{r.capacity ?? 30} places · {(r.feeXof || 0).toLocaleString('fr-FR')} FCFA
                        {r.vehicle ? ` · ${r.vehicle}` : ''}{r.driver ? ` · ${r.driver}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canOperate && (
                      <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => showMembers('route', r.id)}>Inscrire un élève</button>
                      )}
                      {canWrite && (
                        <>
                          <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { setOpenId(`edit-route-${r.id}`); setEdit({ name: r.name, vehicle: r.vehicle || '', driver: r.driver || '', capacity: r.capacity, feeXof: r.feeXof }); }}>Modifier</button>
                          <button type="button" className="px-3 py-1 rounded-lg border text-red-700" onClick={() => { if (window.confirm(`Retirer le circuit « ${r.name} » ?`)) run(() => campusApi.updateRoute(r.id, { isActive: false }).then(load)); }}>Retirer</button>
                        </>
                      )}
                    </div>
                    {canOperate && openId === `route-${r.id}` && (
                      <div className="space-y-2">
                        {members.map((m) => (
                          <div key={m.id} className="flex justify-between">
                            <span>{studentName(m)}</span>
                            <button type="button" className="text-red-700" onClick={() => run(async () => { await campusApi.unassignTransport(m.id); await showMembers('route', r.id, true); await load(); })}>Retirer l’élève</button>
                          </div>
                        ))}
                        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!studentId) return; run(async () => { await campusApi.assignTransport({ routeId: r.id, studentId, year }); setStudentId(''); await showMembers('route', r.id, true); await load(); }); }}>
                          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="border rounded-lg px-2 py-1">
                            <option value="">Élève</option>
                            {students.map((s) => <option key={s.id} value={s.id}>{s.lastName} {s.firstName}</option>)}
                          </select>
                          <button className="px-3 py-1 rounded-lg bg-brand text-white">Inscrire</button>
                        </form>
                      </div>
                    )}
                    {openId === `edit-route-${r.id}` && (
                      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await campusApi.updateRoute(r.id, { name: edit.name, vehicle: edit.vehicle, driver: edit.driver, capacity: parseInt(edit.capacity, 10) || 30, feeXof: parseInt(edit.feeXof, 10) || 0 }); setOpenId(''); await load(); }); }}>
                        <input value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="border rounded-lg px-2 py-1" />
                        <input value={edit.vehicle || ''} onChange={(e) => setEdit({ ...edit, vehicle: e.target.value })} placeholder="Véhicule" className="border rounded-lg px-2 py-1" />
                        <input value={edit.driver || ''} onChange={(e) => setEdit({ ...edit, driver: e.target.value })} placeholder="Chauffeur" className="border rounded-lg px-2 py-1" />
                        <input value={edit.capacity ?? ''} onChange={(e) => setEdit({ ...edit, capacity: e.target.value })} className="border rounded-lg px-2 py-1 w-20" />
                        <input value={edit.feeXof ?? ''} onChange={(e) => setEdit({ ...edit, feeXof: e.target.value })} className="border rounded-lg px-2 py-1 w-24" />
                        <button className="px-3 py-1 rounded-lg bg-brand text-white">Enregistrer</button>
                      </form>
                    )}
                  </li>
                ))}
                {routes.length === 0 && (
                  <li className="py-8 text-center text-gray-400 text-sm">
                    Aucun circuit
                  </li>
                )}
              </ul>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              {canWriteCanteen && (
              <form onSubmit={addPlan} className="flex flex-wrap gap-2">
                <input
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Formule (ex: Demi-pension)"
                  className="flex-1 min-w-[160px] border border-gray-200 rounded-xl px-3 py-2.5 text-sm"
                />
                <input
                  type="number"
                  value={planFee}
                  onChange={(e) => setPlanFee(e.target.value)}
                  placeholder="FCFA / mois"
                  className="w-36 border border-gray-200 rounded-xl px-3 py-2.5 text-sm"
                />
                <input value={meals} onChange={(e) => setMeals(e.target.value)} placeholder="Repas / semaine" inputMode="numeric" className="w-36 border border-gray-200 rounded-xl px-3 py-2.5 text-sm" />
                <button
                  disabled={saving}
                  className="flex items-center gap-1 px-4 py-2.5 bg-brand text-white rounded-xl text-sm"
                >
                  <Plus className="w-4 h-4" /> Formule
                </button>
              </form>
              )}
              <ul className="divide-y divide-gray-50">
                {plans.map((p) => (
                  <li key={p.id} className="py-3 text-sm space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-gray-500">
                        {(p.feeXof || 0).toLocaleString('fr-FR')} FCFA · {p.mealsPerWeek} repas/sem · {p._count?.subscriptions ?? 0} élève(s)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canOperateCanteen && (
                      <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => showMembers('plan', p.id)}>Abonner un élève</button>
                      )}
                      {canWriteCanteen && (
                        <>
                          <button type="button" className="px-3 py-1 rounded-lg border" onClick={() => { setOpenId(`edit-plan-${p.id}`); setEdit({ name: p.name, feeXof: p.feeXof, mealsPerWeek: p.mealsPerWeek }); }}>Modifier</button>
                          <button type="button" className="px-3 py-1 rounded-lg border text-red-700" onClick={() => { if (window.confirm(`Retirer la formule « ${p.name} » ?`)) run(() => campusApi.updatePlan(p.id, { isActive: false }).then(load)); }}>Retirer</button>
                        </>
                      )}
                    </div>
                    {canOperateCanteen && openId === `plan-${p.id}` && (
                      <div className="space-y-2">
                        {members.map((m) => (
                          <div key={m.id} className="flex justify-between">
                            <span>{studentName(m)}</span>
                            <button type="button" className="text-red-700" onClick={() => run(async () => { await campusApi.cancelSubscription(m.id); await showMembers('plan', p.id, true); await load(); })}>Résilier</button>
                          </div>
                        ))}
                        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!studentId) return; run(async () => { await campusApi.subscribeCanteen({ planId: p.id, studentId, year }); setStudentId(''); await showMembers('plan', p.id, true); await load(); }); }}>
                          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="border rounded-lg px-2 py-1">
                            <option value="">Élève</option>
                            {students.map((s) => <option key={s.id} value={s.id}>{s.lastName} {s.firstName}</option>)}
                          </select>
                          <button className="px-3 py-1 rounded-lg bg-brand text-white">Abonner</button>
                        </form>
                      </div>
                    )}
                    {openId === `edit-plan-${p.id}` && (
                      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await campusApi.updatePlan(p.id, { name: edit.name, feeXof: parseInt(edit.feeXof, 10) || 0, mealsPerWeek: parseInt(edit.mealsPerWeek, 10) || 5 }); setOpenId(''); await load(); }); }}>
                        <input value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="border rounded-lg px-2 py-1" />
                        <input value={edit.feeXof ?? ''} onChange={(e) => setEdit({ ...edit, feeXof: e.target.value })} className="border rounded-lg px-2 py-1 w-28" />
                        <input value={edit.mealsPerWeek ?? ''} onChange={(e) => setEdit({ ...edit, mealsPerWeek: e.target.value })} className="border rounded-lg px-2 py-1 w-24" />
                        <button className="px-3 py-1 rounded-lg bg-brand text-white">Enregistrer</button>
                      </form>
                    )}
                  </li>
                ))}
                {plans.length === 0 && (
                  <li className="py-8 text-center text-gray-400 text-sm">
                    Aucune formule
                  </li>
                )}
              </ul>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
