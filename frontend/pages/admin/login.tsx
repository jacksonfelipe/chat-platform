import React from 'react';
import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/router';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000';

  const submit = async (e: any) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await axios.post(`${apiBase}/v1/auth/login`, { email, password });
      if (!res.data?.ok || !res.data.token) {
        setErrorMsg(res.data?.error || 'Login falhou');
        setLoading(false);
        return;
      }
      const token = res.data.token;
      if (typeof window !== 'undefined') localStorage.setItem('token', token);

      // validate token and ensure user is admin
      try {
        const me = await axios.get(`${apiBase}/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (!me.data?.ok || !me.data.data?.is_admin) {
          setErrorMsg('Acesso negado: usuário não é administrador');
          localStorage.removeItem('token');
          setLoading(false);
          return;
        }
      } catch (err) {
        setErrorMsg('Erro ao validar token');
        localStorage.removeItem('token');
        setLoading(false);
        return;
      }

      router.push('/admin');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.response?.data?.error || 'Erro ao autenticar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
      <div className="w-full max-w-md bg-white p-6 rounded shadow">
        <h1 className="text-xl font-semibold mb-4">Login Administrativo</h1>
        {errorMsg && <div className="mb-3 text-red-600">{errorMsg}</div>}
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input className="border p-2 rounded" placeholder="Email" value={email} onChange={(e: any) => setEmail(e.target.value)} />
          <input className="border p-2 rounded" placeholder="Senha" type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} />
          <div className="flex justify-between items-center mt-4">
            <button className="cta-primary px-4 py-2" type="submit" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
            <a className="text-sm text-slate-600" href="/">Voltar</a>
          </div>
        </form>
      </div>
    </main>
  );
}
