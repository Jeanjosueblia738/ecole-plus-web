'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authStorage } from '@/lib/auth';
import { canAccessPath } from '@/lib/rbac';

const PUBLIC_PATHS = ['/', '/login', '/inscription', '/onboarding', '/abonnement'];

export default function RoleAccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/super-admin')) {
      setAllowed(true);
      return;
    }

    setAllowed(false);

    if (!authStorage.isLoggedIn()) {
      setAllowed(true);
      return;
    }

    const role = String(authStorage.getUser()?.role || '').toUpperCase();

    if (role === 'STUDENT') {
      authStorage.clear().finally(() => router.replace('/login'));
      return;
    }

    if (role === 'PARENT') {
      if (pathname === '/parent' || pathname.startsWith('/parent/')) {
        setAllowed(true);
        return;
      }
      router.replace('/parent');
      return;
    }

    if (!canAccessPath(role, pathname)) {
      router.replace('/dashboard');
      return;
    }

    setAllowed(true);
  }, [pathname, router]);

  if (!allowed) return null;
  return <>{children}</>;
}
