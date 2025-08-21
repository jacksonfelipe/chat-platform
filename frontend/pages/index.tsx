import Link from 'next/link'
import { useState } from 'react'

const images = [
  'https://images.unsplash.com/photo-1559526324-593bc073d938?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1550792154-6f36f0f0b9b0?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=60'
]

export default function Home(){
  const [i, setI] = useState(0)
  const next = () => setI((i+1) % images.length)
  const prev = () => setI((i-1+images.length) % images.length)

  return (
    <main className="min-h-screen bg-gradient-to-br from-white via-slate-50 to-sky-50">
      <header className="max-w-7xl mx-auto px-6 py-6">
        <nav className="flex items-center justify-between">
          <div className="text-xl font-bold text-slate-900">Chat Platform</div>
          <div className="flex items-center gap-4">
            <Link href="/pricing" className="text-sm text-slate-700 hover:text-slate-900">Preços</Link>
            <Link href="/chat" className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[rgb(var(--color-primary))] to-[rgb(var(--color-accent))] text-white rounded-md shadow">Abrir chat</Link>
            <Link href="/admin" className="text-sm text-slate-700 hover:text-slate-900">Admin</Link>
          </div>
        </nav>
      </header>

      {/* Promo banner */}
      <div className="promo-banner mx-auto max-w-7xl px-6">
        <div className="promo-content flex flex-col md:flex-row items-center justify-between gap-4 p-4 rounded-lg">
          <div>
            <h2 className="text-2xl font-bold text-white">Converse com clientes em tempo real</h2>
            <p className="mt-2 text-white/90">Prove um atendimento mais rápido e converta mais vendas com chat em tempo real e cobrança por assinatura.</p>
          </div>
          <div className="flex gap-3">
            <Link href="/chat" className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-white font-medium bg-black/20">Testar demo</Link>
            <Link href="/pricing" className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-white/30 text-white">Ver planos</Link>
          </div>
        </div>
      </div>

      <section className="max-w-7xl mx-auto px-6 mt-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 leading-tight">Atenda clientes, automatize fluxos e fature com confiança</h1>
            <p className="mt-4 text-lg text-slate-600 max-w-2xl">Uma demonstração de chat moderna com entrega em tempo real (Socket.IO + Redis), cobrança via Stripe e scripts para deploy com Docker Compose. Rápido para prototipar e simples de operar.</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/chat" className="inline-flex items-center gap-2 px-5 py-3 rounded-md text-white font-medium shadow transition-transform transform hover:-translate-y-0.5 bg-gradient-to-r from-[rgb(var(--color-primary))] to-[rgb(var(--color-accent))]">Experimentar demo</Link>
              <Link href="/pricing" className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-gray-200 text-slate-700">Ver planos</Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-500">
              <div>Usado por</div>
              <div className="flex items-center gap-4">
                <div className="h-6 w-24 bg-slate-100 rounded-md" />
                <div className="h-6 w-20 bg-slate-100 rounded-md" />
                <div className="h-6 w-28 bg-slate-100 rounded-md" />
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="hero-card overflow-hidden">
              <div className="p-4 flex flex-col gap-4">
                <div className="rounded-md overflow-hidden">
                  <img src={images[i]} alt="chat preview" className="hero-image w-full h-64 object-cover" />
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-600">Preview do chat</div>
                  <div className="flex gap-2">
                    <button onClick={prev} aria-label="Anterior" className="px-3 py-1 rounded bg-slate-100">◀</button>
                    <button onClick={next} aria-label="Próximo" className="px-3 py-1 rounded bg-slate-100">▶</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="feature-card">
            <h4 className="font-semibold">Tempo real</h4>
            <p className="text-sm text-slate-600 mt-2">Mensagens de baixa latência com Socket.IO e Redis.</p>
          </div>
          <div className="feature-card">
            <h4 className="font-semibold">Cobrança</h4>
            <p className="text-sm text-slate-600 mt-2">Integração com Stripe Checkout para assinaturas seguras.</p>
          </div>
          <div className="feature-card">
            <h4 className="font-semibold">Deploy simples</h4>
            <p className="text-sm text-slate-600 mt-2">Scripts Docker Compose e helpers para VPS prontos.</p>
          </div>
        </section>

        <section className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-lg shadow">
            <h4 className="font-semibold">Recursos em destaque</h4>
            <ul className="mt-4 text-sm text-slate-600 list-disc list-inside space-y-2">
              <li>Roteadores de mensagens e integrações com webhooks</li>
              <li>Escalonamento com Redis adapter para múltiplas instâncias</li>
              <li>Relatórios simples e exportação de dados</li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-lg shadow">
            <h4 className="font-semibold">Testemunhos</h4>
            <div className="mt-4 text-sm text-slate-600 space-y-4">
              <blockquote className="p-4 bg-slate-50 rounded">"Reduzi o tempo de resposta dos clientes em 60%" — Empresa X</blockquote>
              <blockquote className="p-4 bg-slate-50 rounded">"Fácil de integrar e escalável" — Startup Y</blockquote>
            </div>
          </div>
        </section>

      </section>

      <footer className="mt-20 py-12 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Chat Platform — Construído com ❤️
      </footer>
    </main>
  )
}
