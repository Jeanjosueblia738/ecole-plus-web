'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { School, Loader2 } from 'lucide-react';
import { authApi } from '@/lib/api';
import { authStorage } from '@/lib/auth';
import PasswordInput from '@/components/PasswordInput';

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  if (raw.startsWith('/super-admin') || raw.startsWith('/login')) return '/dashboard';
  return raw;
}

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ tenantCode: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await authApi.login(
        form.tenantCode.toUpperCase(),
        form.email,
        form.password
      );
      const role = String(data.user?.role || '').toUpperCase();
      if (role === 'STUDENT') {
        setError('L’élève se connecte uniquement sur l’application mobile.');
        return;
      }
      await authStorage.save(data.access_token, data.user, data.tenant);
      if (data.subscriptionRequired) {
        // Parents n’ont pas accès à /abonnement — espace parent uniquement
        if (role === 'PARENT') {
          router.push('/parent');
          return;
        }
        if (role === 'ADMIN' || role === 'FOUNDER') {
          router.push('/abonnement');
          return;
        }
        router.push(safeNextPath(null));
        return;
      }
      if (role === 'PARENT') {
        router.push('/parent');
        return;
      }
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(safeNextPath(next));
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      setError(
        typeof apiMsg === 'string'
          ? apiMsg
          : 'Code établissement, email ou mot de passe incorrect.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand to-brand-light flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 rounded-2xl border border-white/20 mb-4">
            <School className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white tracking-wider">ECOLE+</h1>
          <p className="text-blue-200 mt-2">Plateforme Éducative Intelligente</p>
        </div>

        {/* Formulaire */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-gray-800 mb-6">Connexion</h2>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Code établissement */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Code établissement
              </label>
              <input
                type="text"
                required
                placeholder="ex: LYCEE-CI-001"
                value={form.tenantCode}
                onChange={(e) => setForm({ ...form, tenantCode: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm uppercase"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="votre@email.ci"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            {/* Mot de passe */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mot de passe
              </label>
              <PasswordInput
                required
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            {/* Bouton */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand hover:bg-brand-dark text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Connexion...</>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-6">
            ECOLE+ — Côte d&apos;Ivoire 2026
          </p>
        </div>
      </div>
    </div>
  );
}