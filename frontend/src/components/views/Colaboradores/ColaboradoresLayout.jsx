import React, { useState, useEffect } from "react";
import { Users, History, ArrowLeft, LogOut } from "lucide-react";
import { KitsTab } from "./KitsTab";
import { AuditoriaTab } from "./AuditoriaTab";
import { PerfilColaborador } from "./PerfilColaborador";
import { apiFetch } from "../../../utils/apiFetch";

export function ColaboradoresLayout({ items, inventory, setGlobalSaidaModal }) {
  const [activeTab, setActiveTab] = useState("kits");
  const [selectedColab, setSelectedColab] = useState(null);
  const [transfers, setTransfers] = useState([]);

  const fetchTransfers = () => {
    apiFetch("/api/transfers")
      .then(res => res.json())
      .then(data => setTransfers(data))
      .catch(console.error);
  };

  useEffect(() => {
    fetchTransfers();
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      {/* Header and Tabs */}
      <header className="flex flex-col gap-4 pb-4 border-b border-borderLight">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-textMain">
              {selectedColab ? `Perfil: ${selectedColab.nome}` : "Colaboradores & Movimentações"}
            </h1>
            <p className="text-textMuted mt-1">
              {selectedColab 
                ? "Visão detalhada do colaborador e linha do tempo." 
                : "Gerencie os equipamentos por colaborador e visualize o histórico global."}
            </p>
          </div>
          
          {selectedColab ? (
            <button 
              onClick={() => setSelectedColab(null)}
              className="btn-secondary flex items-center gap-2"
            >
              <ArrowLeft size={16} /> Voltar
            </button>
          ) : (
            <button 
              onClick={() => setGlobalSaidaModal(true)}
              className="btn-primary bg-rose-600 hover:bg-rose-700 shadow-rose-600/20 flex items-center gap-2"
            >
              <LogOut size={16} /> Registrar Saída
            </button>
          )}
        </div>
        
        {!selectedColab && (
          <div className="flex bg-surfaceHover p-1 rounded-lg w-fit">
            <button
              onClick={() => setActiveTab("kits")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === "kits" 
                  ? "bg-surface shadow-sm text-brand border border-borderLight" 
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              <Users size={16} />
              Visão por Kits
            </button>
            <button
              onClick={() => setActiveTab("auditoria")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === "auditoria" 
                  ? "bg-surface shadow-sm text-brand border border-borderLight" 
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              <History size={16} />
              Auditoria Global
            </button>
          </div>
        )}
      </header>

      {/* Content */}
      <div className="mt-6">
        {selectedColab ? (
          <PerfilColaborador 
            colab={selectedColab} 
            transfers={transfers} 
            inventory={inventory} 
            onRefreshTransfers={fetchTransfers}
          />
        ) : (
          <>
            {activeTab === "kits" && (
              <KitsTab 
                items={items} 
                inventory={inventory} 
                onSelectColab={setSelectedColab} 
              />
            )}
            {activeTab === "auditoria" && <AuditoriaTab transfers={transfers} />}
          </>
        )}
      </div>
    </div>
  );
}
