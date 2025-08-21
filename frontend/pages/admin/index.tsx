import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function AdminHome() {
  const router = useRouter();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('token');
    if (!token) router.replace('/admin/login');
  }, [router]);

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <h1 className="text-3xl font-bold mb-6">Painel Administrativo</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link href="/admin/licenses" className="feature-card block p-6 text-lg font-semibold hover:shadow-lg">Licenças</Link>
        <Link href="/admin/clients" className="feature-card block p-6 text-lg font-semibold hover:shadow-lg">Clientes</Link>
      </div>
      <div className="mt-10">
        <Link href="/" className="cta-primary">Voltar ao site</Link>
      </div>
    </main>
  );
}
