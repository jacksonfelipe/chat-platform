import { useEffect, useState } from 'react';
import axios from 'axios';

export default function StatsAdmin() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/admin/stats`, { withCredentials: true })
      .then(res => setStats(res.data.data || null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <h1 className="text-2xl font-bold mb-6">Estatísticas</h1>
      {loading ? <div>Carregando...</div> : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="feature-card p-6">
            <div className="text-lg font-semibold">Licenças Ativas</div>
            <div className="text-3xl mt-2">{stats?.active ?? '-'}</div>
          </div>
          <div className="feature-card p-6">
            <div className="text-lg font-semibold">Expirando em 7 dias</div>
            <div className="text-3xl mt-2">{stats?.expiring ?? '-'}</div>
          </div>
          <div className="feature-card p-6">
            <div className="text-lg font-semibold">Expiradas</div>
            <div className="text-3xl mt-2">{stats?.expired ?? '-'}</div>
          </div>
        </div>
      )}
    </main>
  );
}
