import { apiFetch } from "../../utils/apiFetch";
import React, { useMemo, useState } from "react";
import { Printer, MapPin, Search, ChevronDown, ChevronRight, Edit, Save, X, Plus, Bot } from "lucide-react";
import { API_URL, today } from "../../hooks/useInventory";

export function ImpressorasView({ items, inventory }) {
  const [search, setSearch] = useState("");
  const [expandedGroups, setExpandedGroups] = useState(new Set());
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ ip: "", departamento: "", filial: "" });
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ ns: "", ip: "", departamento: "", filial: "Matriz" });

  const printers = useMemo(() => {
    return items.filter(i => i.categoria === "Impressoras");
  }, [items]);

  const groupedByFilial = useMemo(() => {
    const groups = {};
    printers.forEach(printer => {
      const filialRaw = printer.filial || "Sem Filial";
      const filialKey = filialRaw.toLowerCase();
      
      if (!groups[filialKey]) {
        groups[filialKey] = { filial: filialRaw, items: [] };
      } else if (groups[filialKey].filial !== filialRaw && filialRaw[0] === filialRaw[0].toUpperCase()) {
        // Se já existir, tentar usar a versão capitalizada como nome principal (ex: "Matriz" ao invés de "MATRIZ")
        if (groups[filialKey].filial === groups[filialKey].filial.toUpperCase()) {
          groups[filialKey].filial = filialRaw;
        }
      }
      groups[filialKey].items.push(printer);
    });

    Object.values(groups).forEach(g => {
      g.items.sort((a, b) => (a.departamento || "").localeCompare(b.departamento || ""));
    });

    return Object.values(groups)
      .filter(g => 
        g.filial.toLowerCase().includes(search.toLowerCase()) || 
        g.items.some(i => (i.departamento || "").toLowerCase().includes(search.toLowerCase()) || (i.ip || "").toLowerCase().includes(search.toLowerCase()))
      )
      .sort((a, b) => a.filial.localeCompare(b.filial));
  }, [printers, search]);

  const toggleGroup = (filial) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(filial)) next.delete(filial);
      else next.add(filial);
      return next;
    });
  };

  const startEdit = (printer, e) => {
    e.stopPropagation();
    setEditingId(printer.id);
    setEditForm({ ip: printer.ip || "", departamento: printer.departamento || "", filial: printer.filial || "" });
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async (printer) => {
    const completeForm = {
      equipamento: printer.equipamento,
      categoria: printer.categoria,
      modelo: printer.modelo,
      ns: printer.ns,
      ip: editForm.ip,
      departamento: editForm.departamento,
      filial: editForm.filial
    };
    
    const fakeModal = { id: printer.id };
    
    const setModal = (val) => {
      if (val === null) setEditingId(null);
    };

    await inventory.salvarEdicao(fakeModal, completeForm, setModal);
  };

  const handleAddPrinter = async () => {
    if (!addForm.filial || !addForm.departamento) return inventory.showToast("Preencha Filial e Setor", "error");
    
    try {
      const res = await apiFetch(`${API_URL}/inventory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipamento: "Impressora",
          categoria: "Impressoras",
          modelo: "Padrão",
          ns: addForm.ns,
          status: "ESTOQUE",
          destinatario: null,
          dataSaida: null,
          dataCadastro: today(),
          ip: addForm.ip,
          filial: addForm.filial,
          departamento: addForm.departamento
        })
      });
      if (res.ok) {
        inventory.showToast("Impressora cadastrada!");
        setIsAddModalOpen(false);
        setAddForm({ ns: "", ip: "", departamento: "", filial: "Matriz" });
        window.location.reload(); // Simple reload to get new data
      } else {
        inventory.showToast("Erro ao cadastrar impressora", "error");
      }
    } catch (e) {
      inventory.showToast("Erro de conexão", "error");
    }
  };

  const rodarRoboMigracao = async () => {
    if (!window.confirm("Deseja rodar o robô para migrar os nomes antigos para o novo formato de Filiais?")) return;
    
    try {
      const res = await apiFetch(`${API_URL}/migrate-printers`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        inventory.showToast(`Robô finalizado! ${data.count} impressoras migradas.`, 'success');
        window.location.reload();
      }
    } catch (e) {
      inventory.showToast('Erro ao rodar robô.', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-borderLight">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-textMain">Impressoras</h1>
            <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-bold border border-primary/20">
              {printers.length} impressoras
            </span>
          </div>
          <p className="text-textMuted mt-1">Gerencie os IPs e setores de impressão de cada filial.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={rodarRoboMigracao}
            className="flex items-center gap-2 bg-textMain text-surface px-4 py-2 rounded-xl text-sm font-bold hover:bg-textMain/90 transition-colors shadow-lg shadow-black/10"
          >
            <Bot size={16} />
            Rodar Robô
          </button>
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
          >
            <Plus size={16} />
            Cadastrar
          </button>
        </div>
      </header>

      <div className="glass-card p-4 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
          <input 
            type="text"
            placeholder="Buscar por filial, setor ou IP..."
            className="input-modern w-full pl-10"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background/50 border-b border-borderLight text-textMuted text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-6 py-4">Filial / Setor</th>
                <th className="px-6 py-4">Nº Série</th>
                <th className="px-6 py-4">Endereço IP</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderLight/50">
              {groupedByFilial.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-textMuted">
                    Nenhuma impressora encontrada.
                  </td>
                </tr>
              ) : (
                groupedByFilial.map(group => {
                  const isExpanded = expandedGroups.has(group.filial) || search.length > 0;
                  return (
                    <React.Fragment key={group.filial}>
                      <tr 
                        onClick={() => toggleGroup(group.filial)}
                        className="hover:bg-black/[0.03] transition-colors cursor-pointer group bg-black/[0.01]"
                      >
                        <td className="px-6 py-4" colSpan="4">
                          <div className="flex items-center gap-3">
                            <button className="text-textMuted hover:text-textMain transition-colors">
                              {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                            </button>
                            <div className="flex items-center gap-2">
                              <MapPin size={18} className="text-primary" />
                              <span className="font-bold text-textMain text-base">{group.filial}</span>
                              <span className="ml-2 bg-borderLight text-textMuted px-2 py-0.5 rounded-full text-xs font-semibold">
                                {group.items.length} 
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && group.items.map(printer => {
                        const isEditing = editingId === printer.id;
                        return (
                          <tr key={printer.id} className="hover:bg-black/[0.02] transition-colors">
                            <td className="px-6 py-4 pl-14">
                              {isEditing ? (
                                <div className="flex flex-col gap-2 min-w-[200px]">
                                  <input 
                                    className="input-modern w-full text-xs py-1"
                                    value={editForm.filial}
                                    onChange={e => setEditForm({...editForm, filial: e.target.value})}
                                    placeholder="Filial..."
                                  />
                                  <input 
                                    className="input-modern w-full text-xs py-1"
                                    value={editForm.departamento}
                                    onChange={e => setEditForm({...editForm, departamento: e.target.value})}
                                    placeholder="Setor..."
                                  />
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-textMain font-medium">
                                  <Printer size={15} className="text-textMuted" />
                                  {printer.departamento || "Geral"}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 font-mono text-xs text-textMuted uppercase">
                              {printer.ns || "-"}
                            </td>
                            <td className="px-6 py-4">
                              {isEditing ? (
                                <input 
                                  className="input-modern w-full font-mono text-sm"
                                  value={editForm.ip}
                                  onChange={e => setEditForm({...editForm, ip: e.target.value})}
                                  placeholder="192.168..."
                                />
                              ) : (
                                <span className={printer.ip ? "font-mono font-medium text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded" : "text-textMuted italic"}>
                                  {printer.ip || "Sem IP"}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {isEditing ? (
                                <div className="flex items-center justify-end gap-2">
                                  <button onClick={cancelEdit} className="p-1.5 text-textMuted hover:bg-black/5 rounded-lg transition-colors">
                                    <X size={16} />
                                  </button>
                                  <button onClick={() => saveEdit(printer)} className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors">
                                    <Save size={16} />
                                  </button>
                                </div>
                              ) : (
                                <button onClick={(e) => startEdit(printer, e)} className="p-1.5 text-textMuted hover:text-primary hover:bg-primary/5 rounded-lg transition-colors">
                                  <Edit size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-borderLight flex items-center justify-between bg-black/[0.02]">
              <h2 className="font-bold text-lg text-textMain flex items-center gap-2">
                <Printer size={20} className="text-primary" />
                Nova Impressora
              </h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-textMuted hover:text-textMain transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-textMuted mb-1">Filial</label>
                  <input 
                    className="input-modern w-full" 
                    value={addForm.filial} 
                    onChange={e => setAddForm({...addForm, filial: e.target.value})} 
                    placeholder="Matriz, CD..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-textMuted mb-1">Setor</label>
                  <input 
                    className="input-modern w-full" 
                    value={addForm.departamento} 
                    onChange={e => setAddForm({...addForm, departamento: e.target.value})}
                    placeholder="Transferência..."
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-textMuted mb-1">Endereço IP</label>
                <input 
                  className="input-modern w-full font-mono" 
                  value={addForm.ip} 
                  onChange={e => setAddForm({...addForm, ip: e.target.value})}
                  placeholder="192.168.0.1"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-textMuted mb-1">Nº Série</label>
                <input 
                  className="input-modern w-full font-mono uppercase" 
                  value={addForm.ns} 
                  onChange={e => setAddForm({...addForm, ns: e.target.value})}
                  placeholder="SN-DEMO-..."
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-black/[0.02] border-t border-borderLight flex justify-end gap-3">
              <button onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 font-semibold text-textMuted hover:bg-black/5 rounded-xl transition-colors">
                Cancelar
              </button>
              <button onClick={handleAddPrinter} className="px-4 py-2 bg-primary text-primary-foreground font-bold rounded-xl hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">
                Cadastrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
