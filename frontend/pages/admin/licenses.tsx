import { useEffect, useState } from 'react';
import axios from 'axios';

export type License = {
  id: number;
  user?: { id: string; email: string };
  user_id?: string;
  plan?: { id: number; name: string; price_cents?: number };
  plan_id?: number;
  status: string;
  expires_at?: string;
  manual_disabled: boolean;
};

export default function LicensesAdmin() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);

  // UI state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // modal state: { type: 'toggle'|'renew'|'none', id }
  const [modal, setModal] = useState<{ type: 'toggle' | 'renew' | null; id?: number } | null>(null);

  // simple toast notifications
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type?: 'info'|'success'|'error' }>>([]);
  const addToast = (message: string, type: 'info'|'success'|'error' = 'info') => {
    const id = String(Date.now()) + Math.random().toString(36).slice(2,6);
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  };

  const apiBase = process.env.NEXT_PUBLIC_API_URL || '';
  const authHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    setLoading(true);
    axios.get(`${apiBase}/v1/admin/licenses`, { headers: authHeaders() })
      .then(res => setLicenses(res.data.data || []))
      .catch(() => setLicenses([]))
      .finally(() => setLoading(false));
  }, []);

  // client-side filtered + paginated list
  const filtered = licenses.filter(l => {
    if (statusFilter && l.status !== statusFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    if (l.user?.email && l.user.email.toLowerCase().includes(q)) return true;
    if (String(l.user_id || '').toLowerCase().includes(q)) return true;
    if (l.plan?.name && l.plan.name.toLowerCase().includes(q)) return true;
    return false;
  });
  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pageItems = filtered.slice((page-1)*pageSize, page*pageSize);

  const openToggleModal = (id: number) => setModal({ type: 'toggle', id });
  const openRenewModal = (id: number) => setModal({ type: 'renew', id });
  const closeModal = () => setModal(null);

  const toggleLicenseConfirmed = async (id: number) => {
    try {
      await axios.post(`${apiBase}/v1/admin/licenses/${id}/toggle`, {}, { headers: authHeaders() });
      setLicenses(l => l.map(lic => lic.id === id ? { ...lic, manual_disabled: !lic.manual_disabled, status: !lic.manual_disabled ? 'suspended' : 'active' } : lic));
      addToast('Licença atualizada', 'success');
    } catch (e) {
      addToast('Erro ao atualizar licença', 'error');
    } finally {
      closeModal();
    }
  };

  const renewLicenseConfirmed = async (id: number) => {
    try {
      await axios.post(`${apiBase}/v1/admin/licenses/${id}/renew`, { extendByDays: 30 }, { headers: authHeaders() });
      setLicenses(l => l.map(lic => lic.id === id ? { ...lic, status: 'active', expires_at: new Date(Date.now() + 30*86400000).toISOString() } : lic));
      addToast('Licença renovada por 30 dias', 'success');
    } catch (e) {
      addToast('Erro ao renovar licença', 'error');
    } finally {
      closeModal();
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <h1 className="text-2xl font-bold mb-6">Licenças</h1>

      {/* Controls: search + filters */}
      <div className="flex items-center gap-4 mb-4">
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por email, user_id ou plano" className="border p-2 rounded w-80" />
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="border p-2 rounded">
          <option value="">Todos</option>
          <option value="active">Ativas</option>
          <option value="suspended">Suspensas</option>
          <option value="expired">Expiradas</option>
        </select>
        <div className="ml-auto text-sm text-gray-600">Total: {total}</div>
      </div>

      {loading ? <div>Carregando...</div> : (
        <div className="overflow-x-auto bg-white rounded shadow">
          <table className="w-full">
            <thead>
              <tr className="text-left">
                <th className="p-3">ID</th>
                <th className="p-3">Cliente</th>
                <th className="p-3">Plano</th>
                <th className="p-3">Status</th>
                <th className="p-3">Expira em</th>
                <th className="p-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((lic) => (
                <tr key={lic.id} className={lic.manual_disabled ? 'bg-red-50' : ''}>
                  <td className="p-3 align-top">{lic.id}</td>
                  <td className="p-3 align-top">{lic.user?.email || lic.user_id}</td>
                  <td className="p-3 align-top">{lic.plan?.name || lic.plan_id}</td>
                  <td className="p-3 align-top">{lic.status}</td>
                  <td className="p-3 align-top">{lic.expires_at ? new Date(lic.expires_at).toLocaleDateString() : '-'}</td>
                  <td className="p-3 align-top">
                    <button className="cta-primary mr-2" onClick={() => openToggleModal(lic.id)}>{lic.manual_disabled ? 'Ativar' : 'Suspender'}</button>
                    <button className="feature-card" onClick={() => openRenewModal(lic.id)}>Renovar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* pagination controls */}
          <div className="flex items-center justify-between p-3">
            <div>
              Página {page} / {pages}
            </div>
            <div className="flex items-center gap-2">
              <button className="px-3 py-1 border rounded" onClick={() => setPage(p => Math.max(1, p-1))} disabled={page<=1}>Anterior</button>
              <button className="px-3 py-1 border rounded" onClick={() => setPage(p => Math.min(pages, p+1))} disabled={page>=pages}>Próxima</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded shadow p-6 w-96">
            <h3 className="text-lg font-semibold mb-2">Confirmação</h3>
            <p className="mb-4">{modal.type === 'toggle' ? 'Deseja realmente alternar o estado desta licença?' : 'Deseja renovar esta licença por 30 dias?'}</p>
            <div className="flex justify-end gap-2">
              <button className="px-3 py-1 border rounded" onClick={closeModal}>Cancelar</button>
              {modal.type === 'toggle' ? (
                <button className="px-3 py-1 bg-yellow-500 text-white rounded" onClick={() => toggleLicenseConfirmed(modal.id!)}>Confirmar</button>
              ) : (
                <button className="px-3 py-1 bg-green-600 text-white rounded" onClick={() => renewLicenseConfirmed(modal.id!)}>Renovar</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed right-4 top-4 z-50 flex flex-col gap-2">
        {toasts.map(t => (
          <div key={t.id} className={`p-3 rounded shadow text-white ${t.type === 'success' ? 'bg-green-600' : t.type === 'error' ? 'bg-red-600' : 'bg-blue-600'}`}>
            {t.message}
          </div>
        ))}
      </div>

    </main>
  );
}
