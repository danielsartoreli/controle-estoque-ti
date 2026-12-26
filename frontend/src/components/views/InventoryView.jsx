import React, { useState, useMemo } from "react";
import { Search, Plus, ListFilter, SlidersHorizontal, LogOut, RotateCcw, Edit, Trash2, ChevronDown, ChevronRight, Layers, CheckSquare, Square, Wrench, CheckCircle } from "lucide-react";
import { CAT_COLORS, fmtDate } from "../../hooks/useInventory";

export function InventoryView({ 
  items, searchQ, setSearchQ, filterCat, setFilterCat, filterStatus, setFilterStatus,
  setAddModal, setSaidaModal, devolverItem, setEditModal, setDeleteModal,
  setEnvioManutencaoModal, setRetornoManutencaoModal,
  selectedItems, setSelectedItems, setBulkSaidaModal, auth
}) {
  const [expandedGroups, setExpandedGroups] = useState(new Set());

  const isAdmin = auth?.currentUser?.role === 'admin';
  const canManage = isAdmin || auth?.currentUser?.permissions?.gerenciar;
  const canCheckout = isAdmin || auth?.currentUser?.permissions?.registrar;

  const cats = ["Todos", ...new Set(items.map(i => i.categoria))];
  const stats = ["Todos", "ESTOQUE", "SAÍDA", "MANUTENÇÃO"];

  const groupedItems = useMemo(() => {
    const groups = items.reduce((acc, item) => {
      const key = `${item.equipamento}|${item.modelo}|${item.categoria}`;
      if (!acc[key]) {
        acc[key] = {
          key,
          equipamento: item.equipamento,
          modelo: item.modelo,
          categoria: item.categoria,
          status: "MIXED",
          destinatario: "Vários",
          dataSaida: null,
          items: [],
          count: 0,
          estoqueCount: 0
        };
      }
      acc[key].items.push(item);
      acc[key].count++;
      if (item.status === "ESTOQUE") {
        acc[key].estoqueCount++;
      }
      return acc;
    }, {});
    return Object.values(groups).sort((a, b) => a.equipamento.localeCompare(b.equipamento));
  }, [items]);

  const toggleGroup = (key) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelection = (id) => {
    if (!setSelectedItems || !canCheckout) return;
    setSelectedItems(prev => {
      if (prev.includes(id)) return prev.filter(i => i !== id);
      return [...prev, id];
    });
  };

  const renderItemActions = (item) => (
    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
      {canCheckout && (
        item.status === "ESTOQUE" ? (
          <>
            <button 
              onClick={() => setSaidaModal(item)}
              className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors tooltip"
              title="Registrar Saída"
            >
              <LogOut size={16} />
            </button>
            <button 
              onClick={() => setEnvioManutencaoModal(item)}
              className="p-1.5 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors tooltip"
              title="Enviar para Manutenção"
            >
              <Wrench size={16} />
            </button>
          </>
        ) : item.status === "SAÍDA" ? (
          <>
            <button 
              onClick={() => devolverItem(item.id, item.equipamento)}
              className="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-colors tooltip"
              title="Devolver ao Estoque"
            >
              <RotateCcw size={16} />
            </button>
            <button 
              onClick={() => setEnvioManutencaoModal(item)}
              className="p-1.5 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors tooltip"
              title="Enviar para Manutenção"
            >
              <Wrench size={16} />
            </button>
          </>
        ) : item.status === "MANUTENÇÃO" ? (
          <button 
            onClick={() => setRetornoManutencaoModal(item)}
            className="p-1.5 text-blue-500 hover:bg-blue-500/10 rounded-lg transition-colors tooltip"
            title="Registrar Retorno de Manutenção"
          >
            <CheckCircle size={16} />
          </button>
        ) : null
      )}
      {canManage && (
        <>
          <button 
            onClick={() => setEditModal(item)}
            className="p-1.5 text-textMuted hover:text-textMain hover:bg-black/5 rounded-lg transition-colors"
            title="Editar"
          >
            <Edit size={16} />
          </button>
          <button 
            onClick={() => setDeleteModal({id: item.id, nomeItem: item.equipamento})}
            className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
            title="Excluir"
          >
            <Trash2 size={16} />
          </button>
        </>
      )}
    </div>
  );

  const renderItemRow = (item, isSubRow = false) => {
    const isSelected = selectedItems && selectedItems.includes(item.id);
    const canSelect = canCheckout && setSelectedItems && item.status === "ESTOQUE";

    return (
      <tr key={item.id} className={`hover:bg-black/[0.02] transition-colors group ${isSubRow ? "bg-black/[0.01]" : ""} ${isSelected ? "bg-primary/5" : ""}`}>
        <td className={`px-6 py-4 flex items-center gap-3 ${isSubRow ? "pl-14" : ""}`}>
          {canSelect && (
            <button onClick={(e) => { e.stopPropagation(); toggleSelection(item.id); }} className="text-textMuted hover:text-primary transition-colors">
              {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
            </button>
          )}
          <div>
            <div className="font-semibold text-textMain">{item.equipamento}</div>
            <div className="text-xs text-textMuted max-w-[200px] truncate" title={item.modelo}>{item.modelo || "—"}</div>
          </div>
        </td>
        <td className="px-6 py-4 font-mono text-xs text-textMuted">{item.ns}</td>
        <td className="px-6 py-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-borderLight bg-surface">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: CAT_COLORS[item.categoria] || "#64748b" }} />
            {item.categoria}
          </span>
        </td>
        <td className="px-6 py-4">
          {item.status === "ESTOQUE" ? (
            <span className="inline-flex px-2 py-1 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 rounded-md text-xs font-bold tracking-wide">
              ESTOQUE
            </span>
          ) : item.status === "SAÍDA" ? (
            <span className="inline-flex px-2 py-1 bg-rose-500/10 text-rose-600 border border-rose-500/20 rounded-md text-xs font-bold tracking-wide">
              EM CAMPO
            </span>
          ) : item.status === "MANUTENÇÃO" ? (
            <span className="inline-flex px-2 py-1 bg-amber-500/10 text-amber-600 border border-amber-500/20 rounded-md text-xs font-bold tracking-wide">
              MANUTENÇÃO
            </span>
          ) : (
            <span className="inline-flex px-2 py-1 bg-gray-500/10 text-gray-600 border border-gray-500/20 rounded-md text-xs font-bold tracking-wide">
              {item.status}
            </span>
          )}
        </td>
        <td className="px-6 py-4">
          {item.status === "SAÍDA" ? (
            <div>
              <div className="text-textMain font-medium">{item.destinatario}</div>
              <div className="text-xs text-textMuted">{fmtDate(item.dataSaida)}</div>
            </div>
          ) : (
            <span className="text-textMuted">—</span>
          )}
        </td>
        <td className="px-6 py-4 text-right">
          {renderItemActions(item)}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative pb-20">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-borderLight">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-textMain">Inventário Geral</h1>
            <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-bold border border-primary/20">
              {items.length} {items.length === 1 ? 'ativo' : 'ativos'}
            </span>
          </div>
          <p className="text-textMuted mt-1">Gerencie, cadastre e movimente seus ativos.</p>
        </div>
        {canManage && (
          <button onClick={() => setAddModal(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Novo Ativo
          </button>
        )}
      </header>

      {/* Controls Bar */}
      <div className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
          <input 
            type="text" 
            placeholder="Buscar por equipamento, modelo, N/S ou responsável..." 
            value={searchQ} 
            onChange={(e) => setSearchQ(e.target.value)}
            className="input-modern w-full pl-10"
          />
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <ListFilter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted pointer-events-none" />
            <select 
              value={filterCat} 
              onChange={e => setFilterCat(e.target.value)}
              className="input-modern pl-9 pr-8 appearance-none bg-surface/50 font-medium cursor-pointer"
            >
              {cats.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          
          <div className="relative">
            <SlidersHorizontal size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted pointer-events-none" />
            <select 
              value={filterStatus} 
              onChange={e => setFilterStatus(e.target.value)}
              className="input-modern pl-9 pr-8 appearance-none bg-surface/50 font-medium cursor-pointer"
            >
              {stats.map(s => <option key={s} value={s}>{s === 'Todos' ? 'Status' : s}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-borderLight bg-black/[0.02]">
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Ativo</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Nº Série / Qtd</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Categoria</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Status</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Destino/Resp</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderLight/50">
              {groupedItems.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-textMuted">
                    Nenhum ativo encontrado para os filtros atuais.
                  </td>
                </tr>
              ) : (
                groupedItems.map(group => {
                  if (group.count === 1) {
                    return renderItemRow(group.items[0]);
                  }
                  
                  const isExpanded = expandedGroups.has(group.key);
                  return (
                    <React.Fragment key={group.key}>
                      <tr 
                        onClick={() => toggleGroup(group.key)}
                        className="hover:bg-black/[0.03] transition-colors cursor-pointer group bg-black/[0.01]"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <button className="text-textMuted hover:text-textMain transition-colors">
                              {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                            </button>
                            <div>
                              <div className="font-semibold text-textMain">{group.equipamento}</div>
                              <div className="text-xs text-textMuted max-w-[200px] truncate" title={group.modelo}>{group.modelo || "—"}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-primary font-medium bg-primary/10 w-fit px-3 py-1 rounded-full text-xs">
                            <Layers size={14} />
                            {group.count} unidades
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-borderLight bg-surface">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: CAT_COLORS[group.categoria] || "#64748b" }} />
                            {group.categoria}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-primary font-medium bg-primary/10 w-fit px-3 py-1 rounded-full text-xs">
                            {group.estoqueCount} em estoque
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs text-textMuted">
                            {group.count - group.estoqueCount > 0 ? `${group.count - group.estoqueCount} em uso` : "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right text-xs text-textMuted">
                          Clique para expandir
                        </td>
                      </tr>
                      {/* Expanded Sub-rows */}
                      {isExpanded && group.items.map(item => renderItemRow(item, true))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Action Bar for Bulk Select */}
      {selectedItems && selectedItems.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-surface border border-borderLight shadow-[0_10px_40px_rgba(0,0,0,0.15)] rounded-2xl px-6 py-4 flex items-center gap-6 animate-in slide-in-from-bottom-8 duration-300 z-50">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs">
              {selectedItems.length}
            </div>
            <span className="font-semibold text-textMain text-sm">itens selecionados</span>
          </div>
          <div className="w-px h-6 bg-borderLight"></div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSelectedItems([])}
              className="text-textMuted hover:text-textMain text-sm font-medium transition-colors"
            >
              Cancelar
            </button>
            <button 
              onClick={() => setBulkSaidaModal(true)}
              className="btn-primary shadow-lg"
            >
              Montar Kit / Registrar Saída
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
