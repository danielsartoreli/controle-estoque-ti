import { useEffect, useState } from 'react'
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
        Demonstração somente para consulta · Todos os dados são fictícios · Sem login, servidor ou conexão à IA.
      </p>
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
