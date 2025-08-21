import { useEffect, useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/router';

export default function ClientsAdmin() {
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000';
  const authHeaders = () => {
    if (typeof window === 'undefined') return {};
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && !localStorage.getItem('token')) {
      router.replace('/admin/login');
      return;
    }
    axios.get(`${apiBase}/v1/admin/clients`, { headers: authHeaders() })
      .then(res => setClients(res.data.data || []))
      .catch(err => {
        console.error('Failed to fetch clients', err);
        // if unauthorized, redirect to login
        if (err?.response?.status === 401) router.replace('/admin/login');
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <h1 className="text-2xl font-bold mb-6">Clientes</h1>
      {loading ? <div>Carregando...</div> : (
        <table className="w-full bg-white rounded shadow">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Email</th>
              <th>Licenças</th>
              <th>Assinaturas</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td>
                <td>{c.name}</td>
                <td>{c.email}</td>
                <td>{c.licenses?.length || 0}</td>
                <td>{c.subscriptions?.length || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
