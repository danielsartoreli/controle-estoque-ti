import { useEffect, useRef, useState } from 'react'
import { bindAnalytics } from './analytics.mjs'
import { useInventory } from '../src/hooks/useInventory'
import { DashboardLayout } from '../src/components/layout/DashboardLayout'
import { MetricsDashboard } from '../src/components/views/MetricsDashboard'
import { InventoryView } from '../src/components/views/InventoryView'
import { RelatoriosView } from '../src/components/views/RelatoriosView'
import { KitsTab } from '../src/components/views/Colaboradores/KitsTab'
import logo from '../public/stockos-logo-dark.svg?url'
const guest = { nome: 'Visitante Demo', role: 'visitante', permissions: { visualizar: true, registrar: false, gerenciar: false } }
const auth = { currentUser: guest }
const views = ['dashboard', 'inventario', 'colaboradores', 'relatorios']
export default function DemoApp() {
  const consentRef = useRef(null)
  useEffect(() => bindAnalytics(consentRef.current), [])
  const inventory = useInventory(guest)
  const [theme, setTheme] = useState('light')
  const [view, setView] = useState(() => views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard')
  const [filterCat, setFilterCat] = useState('Todos')
  const [filterStatus, setFilterStatus] = useState('Todos')
  const [searchQ, setSearchQ] = useState('')
  const [selectedColab, setSelectedColab] = useState(null)
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme) }, [theme])
  return (
    <DashboardLayout view={view} setView={setView} today="Demonstração" theme={theme}
      toggleTheme={() => setTheme(t => t === 'light' ? 'dark' : 'light')} auth={auth}
      demoViews={views} logoSrc={logo}>
      <p role="note" className="mb-5 px-4 py-3 rounded-lg bg-surface border border-borderLight text-sm text-textMuted">
        Demonstração somente para consulta · Todos os dados são fictícios · Sem login, backend de inventário ou conexão à IA.
      </p>
      <aside className="mb-5 px-4 py-2 rounded-lg border border-borderLight text-xs text-textMuted print:hidden" aria-label="Privacidade das estatísticas">
        <label className="flex items-center gap-2 font-medium"><input ref={consentRef} type="checkbox" disabled /> Permitir estatísticas de visita</label>
        <p className="mt-1">Opcional: o Umami gera métricas de acesso e localização aproximada a partir da conexão, sem cookies de rastreamento ou dados do inventário. Você pode desativar aqui. <a className="underline" href="https://umami.is/privacy-faq" target="_blank" rel="noopener noreferrer">Privacidade do provedor</a>.</p>
      </aside>
      {view === 'dashboard' && <MetricsDashboard {...inventory} setFilterCat={setFilterCat} setView={setView} />}
      {view === 'inventario' && <InventoryView items={inventory.getFilteredItems(filterCat, filterStatus, searchQ)}
        searchQ={searchQ} setSearchQ={setSearchQ} filterCat={filterCat} setFilterCat={setFilterCat}
        filterStatus={filterStatus} setFilterStatus={setFilterStatus} auth={auth} />}
      {view === 'colaboradores' && <section className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight text-textMain">Colaboradores & Kits</h1>
        {!selectedColab ? <KitsTab items={inventory.items} inventory={inventory} onSelectColab={setSelectedColab} /> :
          <div className="glass-card p-6 space-y-4">
            <button className="btn-secondary" onClick={() => setSelectedColab(null)}>Voltar</button>
            <h2 className="text-xl font-bold">{selectedColab.nome}</h2><p className="text-textMuted">{selectedColab.departamento}</p>
            <ul className="divide-y divide-borderLight">{selectedColab.itens.map(item =>
              <li key={item.id} className="py-3">{item.equipamento} · {item.modelo} · {item.ns}</li>)}</ul>
          </div>}
      </section>}
      {view === 'relatorios' && <RelatoriosView items={inventory.items} inventory={inventory} />}
    </DashboardLayout>
  )
}
