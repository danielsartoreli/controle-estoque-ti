import React, { useState, useMemo } from "react";
import { X, AlertTriangle, Save, LogOut, Wrench, ArrowLeftRight, ArrowDown, Search, Check, Layers, RotateCcw, Box } from "lucide-react";
import { isPeripheralCategory } from "../../utils/categoryUtils";

function ModalBase({ title, onClose, children, maxWidth = "max-w-md" }) {
  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div 
        className={`bg-surface border border-borderLight rounded-2xl w-full ${maxWidth} shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-6 border-b border-borderLight bg-background/50">
          <h3 className="text-xl font-bold text-textMain">{title}</h3>
          <button onClick={onClose} className="text-textMuted hover:text-textMain transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

export function SaidaModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title={`Saída: ${modal.equipamento}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Destinatário *</label>
          <input 
            autoFocus
            className="input-modern w-full"
            value={form.destinatario}
            onChange={e => setForm({...form, destinatario: e.target.value})}
            placeholder="Ex: João Silva"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Departamento</label>
          <input 
            className="input-modern w-full"
            value={form.departamento}
            onChange={e => setForm({...form, departamento: e.target.value})}
            placeholder="Ex: Marketing"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Observações</label>
          <textarea 
            className="input-modern w-full resize-none"
            rows={3}
            value={form.observacao}
            onChange={e => setForm({...form, observacao: e.target.value})}
            placeholder="Motivo da saída..."
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary bg-rose-600 hover:bg-rose-700 shadow-rose-600/20 flex items-center gap-2">
            <LogOut size={16} /> Confirmar Saída
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

const CATS = ["Impressoras", "Periféricos", "Notebooks", "Celulares", "VOIP", "Monitores", "Coletor"];

export function AddModal({ open, form, setForm, onClose, onConfirm }) {
  if (!open) return null;
  const isPeripheral = isPeripheralCategory(form.categoria);

  return (
    <ModalBase title="Adicionar Ativo" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Equipamento *</label>
          <input 
            autoFocus required className="input-modern w-full"
            value={form.equipamento} onChange={e => setForm({...form, equipamento: e.target.value})}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Categoria *</label>
          <select 
            className="input-modern w-full"
            value={form.categoria} onChange={e => setForm({...form, categoria: e.target.value})}
          >
            {CATS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Modelo</label>
          <input 
            className="input-modern w-full"
            value={form.modelo} onChange={e => setForm({...form, modelo: e.target.value})}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          {!isPeripheral && <div>
            <label htmlFor="asset-serial-number" className="block text-sm font-medium text-textMuted mb-1">Nº Série (N/S) *</label>
            <input 
              id="asset-serial-number"
              required
              className="input-modern w-full uppercase"
              value={form.ns} onChange={e => setForm({...form, ns: e.target.value})}
            />
          </div>}
          <div className={isPeripheral ? "col-span-2" : ""}>
            <label className="block text-sm font-medium text-textMuted mb-1">Quantidade</label>
            <input 
              type="number" min="1" required className="input-modern w-full"
              value={form.quantidade || 1} onChange={e => setForm({...form, quantidade: parseInt(e.target.value) || 1})}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1" title="Informe o valor individual de cada unidade, não o total da nota fiscal">
              Valor Unitário de Compra (R$)
            </label>
            <input 
              type="number" step="0.01" min="0" className="input-modern w-full" placeholder="0.00 (por unidade)"
              value={form.valorCompra || ""} onChange={e => setForm({...form, valorCompra: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Nota Fiscal (NF-e)</label>
            <input 
              className="input-modern w-full" placeholder="Ex: 123456"
              value={form.nfe || ""} onChange={e => setForm({...form, nfe: e.target.value})}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Data da Compra</label>
            <input 
              type="date" className="input-modern w-full"
              value={form.dataCompra || ""} onChange={e => setForm({...form, dataCompra: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Garantia</label>
            <input 
              className="input-modern w-full" placeholder="Ex: 12 meses"
              value={form.garantia || ""} onChange={e => setForm({...form, garantia: e.target.value})}
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save size={16} /> Salvar
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function EditModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  const isPeripheral = isPeripheralCategory(form.categoria);

  return (
    <ModalBase title="Editar Ativo" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Equipamento *</label>
          <input 
            autoFocus required className="input-modern w-full"
            value={form.equipamento} onChange={e => setForm({...form, equipamento: e.target.value})}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Categoria *</label>
          <select 
            className="input-modern w-full"
            value={form.categoria} onChange={e => setForm({...form, categoria: e.target.value})}
          >
            {CATS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Modelo</label>
          <input 
            className="input-modern w-full"
            value={form.modelo} onChange={e => setForm({...form, modelo: e.target.value})}
          />
        </div>
        {!isPeripheral && <div>
          <label htmlFor="edit-asset-serial-number" className="block text-sm font-medium text-textMuted mb-1">Número de Série (N/S) *</label>
          <input 
            id="edit-asset-serial-number"
            required
            className="input-modern w-full uppercase"
            value={form.ns} onChange={e => setForm({...form, ns: e.target.value})}
          />
        </div>}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1" title="Informe o valor individual de cada unidade, não o total da nota fiscal">
              Valor Unitário de Compra (R$)
            </label>
            <input 
              type="number" step="0.01" min="0" className="input-modern w-full" placeholder="0.00 (por unidade)"
              value={form.valorCompra || ""} onChange={e => setForm({...form, valorCompra: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Nota Fiscal (NF-e)</label>
            <input 
              className="input-modern w-full" placeholder="Ex: 123456"
              value={form.nfe || ""} onChange={e => setForm({...form, nfe: e.target.value})}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Data da Compra</label>
            <input 
              type="date" className="input-modern w-full"
              value={form.dataCompra || ""} onChange={e => setForm({...form, dataCompra: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Garantia</label>
            <input 
              className="input-modern w-full" placeholder="Ex: 12 meses"
              value={form.garantia || ""} onChange={e => setForm({...form, garantia: e.target.value})}
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save size={16} /> Atualizar
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function DeleteModal({ modal, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title="Excluir Ativo" onClose={onClose}>
      <div className="text-center">
        <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
          <AlertTriangle size={32} />
        </div>
        <p className="text-textMain font-medium mb-1">Tem certeza que deseja excluir?</p>
        <p className="text-rose-400 font-bold text-lg mb-6">{modal.nomeItem}</p>
        
        <div className="flex justify-center gap-3">
          <button onClick={onClose} className="btn-secondary">Cancelar</button>
          <button onClick={onConfirm} className="btn-primary bg-rose-600 hover:bg-rose-700 shadow-rose-600/20">
            Sim, Excluir
          </button>
        </div>
      </div>
    </ModalBase>
  );
}

export function BulkSaidaModal({ open, selectedIds, form, setForm, onClose, onConfirm }) {
  if (!open) return null;
  return (
    <ModalBase title={`Saída em Lote (${selectedIds.length} itens)`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-primary text-sm font-medium mb-4">
          Você está prestes a transferir {selectedIds.length} ativos para o mesmo destino.
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Destinatário (Colaborador) *</label>
          <input 
            autoFocus
            className="input-modern w-full"
            value={form.destinatario}
            onChange={e => setForm({...form, destinatario: e.target.value})}
            placeholder="Ex: João Silva"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Departamento / Setor</label>
          <input 
            className="input-modern w-full"
            value={form.departamento}
            onChange={e => setForm({...form, departamento: e.target.value})}
            placeholder="Ex: Marketing"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Observações Comuns</label>
          <textarea 
            className="input-modern w-full resize-none"
            rows={3}
            value={form.observacao}
            onChange={e => setForm({...form, observacao: e.target.value})}
            placeholder="Motivo da saída..."
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <LogOut size={16} /> Confirmar Entrega do Kit
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function EditTransferModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title={`Editar Movimentação - ${modal.item?.equipamento || 'Ativo'}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Responsável / Destinatário</label>
          <input 
            autoFocus
            className="input-modern w-full"
            value={form.responsavel}
            onChange={e => setForm({...form, responsavel: e.target.value})}
            placeholder="Ex: João Silva"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Destino / Departamento</label>
          <input 
            className="input-modern w-full"
            value={form.destino}
            onChange={e => setForm({...form, destino: e.target.value})}
            placeholder="Ex: Filial Centro"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Data de Saída</label>
          <input 
            type="text"
            className="input-modern w-full"
            value={form.dataSaida}
            onChange={e => setForm({...form, dataSaida: e.target.value})}
            placeholder="DD/MM/AAAA"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Notas / Observações</label>
          <textarea 
            className="input-modern w-full resize-none"
            rows={3}
            value={form.notas || ''}
            onChange={e => setForm({...form, notas: e.target.value})}
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save size={16} /> Salvar Alterações
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function EditColaboradorModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title={`Editar Colaborador - ${modal.nome}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-600 text-sm font-medium mb-4 flex gap-2 items-start">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>Isso atualizará o nome e setor de todos os {modal.itensCount} itens vinculados a este colaborador!</span>
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Nome do Colaborador *</label>
          <input 
            autoFocus
            className="input-modern w-full"
            value={form.nomeNovo}
            onChange={e => setForm({...form, nomeNovo: e.target.value})}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Setor / Departamento *</label>
          <input 
            className="input-modern w-full"
            value={form.departamentoNovo}
            onChange={e => setForm({...form, departamentoNovo: e.target.value})}
            required
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save size={16} /> Salvar Alterações
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function GlobalSaidaModal({ open, form, setForm, items, onClose, onConfirm }) {
  if (!open) return null;
  
  // Apenas itens em estoque podem receber saída
  const availableItems = items.filter(i => i.status === "ESTOQUE");

  return (
    <ModalBase title="Registrar Saída" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Selecione o Ativo *</label>
          <select 
            required 
            className="input-modern w-full"
            value={form.itemId}
            onChange={e => setForm({...form, itemId: e.target.value})}
          >
            <option value="">Selecione...</option>
            {availableItems.map(item => (
              <option key={item.id} value={item.id}>
                {item.equipamento} - NS: {item.ns} ({item.categoria})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Destinatário *</label>
          <input 
            className="input-modern w-full"
            value={form.destinatario}
            onChange={e => setForm({...form, destinatario: e.target.value})}
            placeholder="Ex: João Silva"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Departamento</label>
          <input 
            className="input-modern w-full"
            value={form.departamento}
            onChange={e => setForm({...form, departamento: e.target.value})}
            placeholder="Ex: Marketing"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Observações</label>
          <textarea 
            className="input-modern w-full resize-none"
            rows={3}
            value={form.observacao}
            onChange={e => setForm({...form, observacao: e.target.value})}
            placeholder="Motivo da saída..."
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary bg-rose-600 hover:bg-rose-700 shadow-rose-600/20 flex items-center gap-2" disabled={!form.itemId}>
            <LogOut size={16} /> Confirmar Saída
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function EnvioManutencaoModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title={`Enviar p/ Manutenção: ${modal.equipamento}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Assistência / Fornecedor *</label>
          <input 
            autoFocus
            className="input-modern w-full"
            value={form.fornecedor}
            onChange={e => setForm({...form, fornecedor: e.target.value})}
            placeholder="Ex: Assistência Técnica Central"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">Defeito Apresentado *</label>
          <input 
            className="input-modern w-full"
            value={form.defeito}
            onChange={e => setForm({...form, defeito: e.target.value})}
            placeholder="Ex: Bateria não carrega"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Data de Envio *</label>
            <input 
              type="date"
              className="input-modern w-full"
              value={form.dataEnvio}
              onChange={e => setForm({...form, dataEnvio: e.target.value})}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Previsão de Retorno</label>
            <input 
              type="date"
              className="input-modern w-full"
              value={form.previsaoRetorno}
              onChange={e => setForm({...form, previsaoRetorno: e.target.value})}
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary bg-amber-600 hover:bg-amber-700 shadow-amber-600/20 flex items-center gap-2">
            <Wrench size={16} /> Enviar
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function RetornoManutencaoModal({ modal, form, setForm, onClose, onConfirm }) {
  if (!modal) return null;
  return (
    <ModalBase title={`Retorno de Manutenção: ${modal.equipamento}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onConfirm(); }} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Data de Retorno *</label>
            <input 
              type="date"
              autoFocus
              className="input-modern w-full"
              value={form.dataRetorno}
              onChange={e => setForm({...form, dataRetorno: e.target.value})}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Custo (R$)</label>
            <input 
              type="number" step="0.01" min="0"
              className="input-modern w-full"
              value={form.custo}
              onChange={e => setForm({...form, custo: e.target.value})}
              placeholder="Ex: 150.00"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 mt-4 mb-2">
          <input 
            type="checkbox"
            id="resolvido"
            checked={form.resolvido}
            onChange={e => setForm({...form, resolvido: e.target.checked})}
            className="w-4 h-4 text-primary rounded border-borderLight"
          />
          <label htmlFor="resolvido" className="text-sm font-medium text-textMain">
            Problema foi resolvido?
          </label>
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save size={16} /> Registrar Retorno
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

export function SwapModal({ item, stockItems = [], onClose, onConfirm, isSubmitting = false }) {
  if (!item) return null;

  const [selectedStockId, setSelectedStockId] = useState("");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState(item.categoria || "TODAS");
  const [motivo, setMotivo] = useState("Equipamento cadastrado incorretamente no colaborador");

  const filteredStock = useMemo(() => {
    return stockItems.filter(st => {
      if (st.id === item.id) return false;
      if (st.status !== "ESTOQUE") return false;
      if (catFilter !== "TODAS" && st.categoria !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const equip = (st.equipamento || "").toLowerCase();
        const mod = (st.modelo || "").toLowerCase();
        const ns = (st.ns || "").toLowerCase();
        const nf = (st.nfe || "").toLowerCase();
        return equip.includes(q) || mod.includes(q) || ns.includes(q) || nf.includes(q);
      }
      return true;
    });
  }, [stockItems, item.id, catFilter, search]);

  const selectedStockItem = useMemo(() => {
    return stockItems.find(st => st.id === selectedStockId);
  }, [stockItems, selectedStockId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedStockId || isSubmitting) return;
    onConfirm({
      currentItemId: item.id,
      newItemId: selectedStockId,
      motivo: motivo.trim() || undefined
    });
  };

  const formatBRL = (val) => {
    if (val === null || val === undefined || isNaN(val)) return null;
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
  };

  return (
    <ModalBase title="Trocar Equipamento" onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Banner do Equipamento Atual */}
        <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-rose-500 uppercase flex items-center gap-1.5">
              <RotateCcw size={13} /> Equipamento Atual (Voltará para o Estoque)
            </span>
            <span className="font-mono text-textMuted bg-surface px-2 py-0.5 rounded border border-borderLight/50">
              NS: {item.ns || "N/A"}
            </span>
          </div>
          <div className="font-bold text-base text-textMain">{item.equipamento}</div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-textMuted">
            <span>Categoria: <strong className="text-textMain">{item.categoria || "N/A"}</strong></span>
            {item.modelo && <span>• Modelo: <strong className="text-textMain">{item.modelo}</strong></span>}
            {item.valorCompra && (
              <span>• Valor: <strong className="text-rose-500">{formatBRL(item.valorCompra)}</strong></span>
            )}
            {item.destinatario && <span>• Em uso por: <strong className="text-textMain">{item.destinatario}</strong></span>}
          </div>
        </div>

        {/* Indicador de Transição */}
        <div className="flex items-center justify-center -my-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shadow-sm">
            <ArrowDown size={16} />
          </div>
        </div>

        {/* Seleção do Novo Equipamento em Estoque */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-textMain flex items-center gap-1.5">
              <Box size={16} className="text-primary" />
              Selecione o Novo Equipamento em Estoque *
            </label>
            <span className="text-xs text-textMuted">
              {filteredStock.length} disponível(is)
            </span>
          </div>

          {/* Filtros de Categoria */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              type="button"
              onClick={() => setCatFilter("TODAS")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                catFilter === "TODAS"
                  ? "bg-primary text-white"
                  : "bg-surfaceHover text-textMuted hover:text-textMain"
              }`}
            >
              Todas as Categorias
            </button>
            {CATS.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  catFilter === c
                    ? "bg-primary text-white"
                    : "bg-surfaceHover text-textMuted hover:text-textMain"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Busca por texto */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
            <input 
              type="text"
              placeholder="Buscar por nome, modelo, serial (NS) ou NF..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="input-modern w-full pl-9 text-sm"
            />
          </div>

          {/* Lista de Itens do Estoque */}
          <div className="max-h-56 overflow-y-auto space-y-2 pr-1 border border-borderLight rounded-xl p-2 bg-surface/50">
            {filteredStock.length === 0 ? (
              <div className="text-center py-8 text-sm text-textMuted">
                Nenhum equipamento em estoque encontrado para os filtros selecionados.
              </div>
            ) : (
              filteredStock.map(st => {
                const isSelected = st.id === selectedStockId;
                return (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStockId(st.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-borderLight/60 hover:border-borderLight hover:bg-surfaceHover/50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? "border-primary bg-primary text-white" : "border-borderLight"
                      }`}>
                        {isSelected && <Check size={12} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-textMain truncate">
                          {st.equipamento}
                        </div>
                        <div className="text-xs text-textMuted flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="font-mono bg-surfaceHover px-1.5 py-0.5 rounded">
                            NS: {st.ns || "N/A"}
                          </span>
                          {st.modelo && <span className="truncate max-w-[200px]">{st.modelo}</span>}
                          {st.valorCompra && (
                            <span className="text-emerald-600 font-semibold">
                              {formatBRL(st.valorCompra)}
                            </span>
                          )}
                          {st.nfe && (
                            <span className="font-mono">NF: {st.nfe}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs uppercase font-bold text-textMuted/70 bg-surface px-2 py-1 rounded border border-borderLight shrink-0">
                      {st.categoria}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Resumo da Troca quando selecionado */}
        {selectedStockItem && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <Check size={16} className="shrink-0 text-emerald-500" />
            <div>
              Substituindo <strong>{item.equipamento}</strong> por <strong>{selectedStockItem.equipamento} (NS: {selectedStockItem.ns || 'N/A'})</strong> para <strong>{item.destinatario}</strong>.
            </div>
          </div>
        )}

        {/* Motivo da Troca */}
        <div>
          <label className="block text-sm font-medium text-textMuted mb-1">
            Motivo / Observação da Troca (opcional)
          </label>
          <input 
            className="input-modern w-full text-sm"
            value={motivo}
            onChange={e => setMotivo(e.target.value)}
            placeholder="Ex: Notebook cadastrado incorretamente no colaborador"
          />
        </div>

        {/* Ações */}
        <div className="flex justify-end gap-3 pt-3 border-t border-borderLight">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="btn-secondary">
            Cancelar
          </button>
          <button 
            type="submit" 
            disabled={!selectedStockId || isSubmitting}
            className="btn-primary bg-primary hover:bg-primary/90 flex items-center gap-2 disabled:opacity-50"
          >
            <ArrowLeftRight size={16} />
            {isSubmitting ? "Substituindo..." : "Confirmar Troca"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
