import { LayoutDashboard, Boxes, Send, Settings, Sun, Moon, Users, LogOut, Printer, FileText } from "lucide-react";

export function DashboardLayout({ view, setView, today, children, drawerOpen, setDrawerOpen, theme, toggleTheme, auth, demoViews, logoSrc = "/stockos-logo-dark.svg" }) {
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
    { id: "inventario", label: "Inventário Geral", icon: <Boxes size={18} /> },
    { id: "colaboradores", label: "Colaboradores & Kits", icon: <Users size={18} /> },
    { id: "relatorios", label: "Relatórios", icon: <FileText size={18} /> },
    { id: "impressoras", label: "Impressoras", icon: <Printer size={18} /> },
    { id: "configuracoes", label: "Configurações", icon: <Settings size={18} /> }
  ];

  return (
    <div className="flex min-h-screen bg-background text-textMain font-sans selection:bg-primary/30 transition-colors duration-300">
      {/* Sidebar - Astryx True-Neutral */}
      <aside className="w-[260px] bg-brand border-r border-white/10 fixed h-screen left-0 top-0 flex flex-col p-6 z-40 shadow-2xl transition-colors duration-300 print:hidden">
        <div className="flex items-center gap-3 mb-10 mt-1">
          <img 
            src={logoSrc}
            alt="StockOS" 
            width={189}
            height={48}
            className="h-12 w-auto object-contain" 
          />
        </div>

        <nav className="flex-1 space-y-2">
          {navItems.filter(btn => !demoViews || demoViews.includes(btn.id)).map(btn => {
            const isActive = view === btn.id;
            return (
              <button
                key={btn.id}
                onClick={() => setView(btn.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 relative group overflow-hidden ${
                  isActive 
                    ? "text-white bg-white/15 shadow-sm ring-1 ring-white/15" 
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className={`transition-transform duration-300 ${isActive ? "scale-110" : "group-hover:scale-110"}`}>
                  {btn.icon}
                </span>
                {btn.label}
              </button>
            );
          })}
        </nav>

        <div className="pt-6 border-t border-white/10 mt-auto flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-white font-bold text-sm">
              {auth.currentUser?.nome.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-white truncate">{auth.currentUser?.nome}</div>
              <div className="text-xs text-white/50 capitalize">{auth.currentUser?.role}</div>
            </div>
          </div>
          
          <div className="flex justify-between items-center">
            <span className="text-xs text-white/50 font-medium">{today}</span>
            <div className="flex gap-2">
              <button 
                onClick={toggleTheme}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors tooltip"
                title="Alternar Tema"
              >
                {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
              </button>
              {!demoViews && <>
              <button 
                onClick={() => setDrawerOpen(!drawerOpen)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors tooltip"
                title="Abrir Assistente"
              >
                ✧
              </button>
              <button 
                onClick={auth.logout}
                className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-300 hover:bg-rose-500 hover:text-white transition-colors tooltip"
                title="Sair"
              >
                <LogOut size={14} />
              </button>
              </>}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 ml-[260px] p-8 lg:p-12 relative print:ml-0 print:p-0">
        <div className="max-w-6xl mx-auto print:max-w-none">
          {children}
        </div>
      </main>
    </div>
  );
}
