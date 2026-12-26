import React, { useState, useMemo } from "react";
import { User, Building2, Send, Clock, Layers, RotateCcw, Box, CheckCircle2, History, ArrowLeftRight } from "lucide-react";
import { CAT_COLORS } from "../../../hooks/useInventory";
import { formatDateBR } from "../../../utils/dateUtils";
import { SwapModal } from "../../ui/Modals";

export function PerfilColaborador({ colab, transfers, inventory, onRefreshTransfers }) {
  const [swapItem, setSwapItem] = useState(null);
  const [isSwapping, setIsSwapping] = useState(false);

  // Derive live items for this collaborator dynamically from inventory
  const activeItems = useMemo(() => {
    const all = inventory?.items || [];
    const colabNome = colab.nome?.trim().toLowerCase();
    const live = all.filter(i => i.status === "SAÍDA" && i.destinatario?.trim().toLowerCase() === colabNome);
    return live.length > 0 ? live : (colab.itens || []);
  }, [inventory?.items, colab.nome, colab.itens]);

  // Filter transfers for this specific person
  const historico = useMemo(() => {
    return transfers
      .filter(t => t.responsavel?.toLowerCase() === colab.nome.toLowerCase())
      .sort((a, b) => {
        const dateA = a.dataRetorno || a.dataSaida || "";
        const dateB = b.dataRetorno || b.dataSaida || "";
        return dateB.localeCompare(dateA); // Newest first
      });
  }, [transfers, colab.nome]);

  const totalValue = activeItems.reduce((acc, item) => {
    if (item.valorCompra) {
      // Assuming valorCompra is numeric or parseable
      return acc + (Number(item.valorCompra) || 0);
    }
    return acc;
  }, 0);

  const handleConfirmSwap = async (params) => {
    try {
      setIsSwapping(true);
      const res = await inventory?.trocarItem(params);
      if (res?.success) {
        setSwapItem(null);
        if (onRefreshTransfers) {
          onRefreshTransfers();
        }
      }
    } finally {
      setIsSwapping(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Colab Header Card */}
      <div className="glass-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <User size={32} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-textMain">{colab.nome}</h2>
            <div className="flex items-center gap-3 text-sm text-textMuted mt-1">
              <span className="flex items-center gap-1.5"><Building2 size={16} /> {colab.departamento}</span>
              <span className="flex items-center gap-1.5"><Layers size={16} /> {activeItems.length} ativos em uso</span>
            </div>
          </div>
        </div>
        {totalValue > 0 && (
          <div className="bg-surface border border-borderLight px-4 py-2 rounded-xl text-right">
            <div className="text-xs text-textMuted uppercase font-semibold">Valor em Equipamentos</div>
            <div className="text-xl font-bold text-brand mt-0.5">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalValue)}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Current Items */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-textMain flex items-center gap-2">
            <Box size={20} className="text-brand" /> Equipamentos em Uso
          </h3>
          
          {activeItems.length === 0 ? (
            <div className="glass-card p-8 text-center text-textMuted">
              Nenhum equipamento em uso no momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {activeItems.map(item => (
                <div key={item.id} className="glass-card p-4 flex flex-col gap-2 group/item relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: CAT_COLORS[item.categoria] || "#64748b" }} />
                  <div className="flex items-start gap-3 pl-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-start gap-2">
                        <div className="text-base font-semibold text-textMain truncate" title={item.equipamento}>
                          {item.equipamento}
                        </div>
                        {item.dataSaida && (
                          <div className="text-xs font-medium text-textMuted flex items-center gap-1 shrink-0 bg-surfaceHover px-2 py-1 rounded" title="Data/Hora de Entrega">
                            <Clock size={12} />
                            {formatDateBR(item.dataSaida, item.updatedAt)}
                          </div>
                        )}
                      </div>
                      <div className="text-sm text-textMuted font-mono truncate mt-1" title={`NS: ${item.ns}`}>
                        NS: {item.ns || "N/A"}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                        <span className="font-bold text-textMuted/70 uppercase">
                          {item.categoria || "Outros"}
                        </span>
                        {item.valorCompra && (
                          <span className="text-brand font-semibold bg-brand/10 px-2 py-0.5 rounded">
                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.valorCompra)}
                          </span>
                        )}
                        {item.nfe && (
                          <span className="text-textMuted font-mono bg-surfaceHover px-2 py-0.5 rounded" title={`Nota Fiscal: ${item.nfe}`}>
                            NF: {item.nfe}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 opacity-0 group-hover/item:opacity-100 transition-opacity mt-2">
                    <button 
                      onClick={() => setSwapItem(item)}
                      className="btn-secondary text-brand hover:border-brand/50 hover:bg-brand/5 flex items-center gap-1.5 py-1.5 px-3 text-xs"
                      title="Substituir por outro equipamento em estoque"
                    >
                      <ArrowLeftRight size={14} /> Trocar
                    </button>
                    <button 
                      onClick={() => inventory?.devolverItem(item.id)}
                      className="btn-secondary text-emerald-500 hover:border-emerald-500/50 hover:bg-emerald-500/5 flex items-center gap-2 py-1.5 px-3 text-xs"
                    >
                      <RotateCcw size={14} /> Devolver
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Timeline */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-textMain flex items-center gap-2">
            <History size={20} className="text-brand" /> Linha do Tempo
          </h3>
          
          <div className="glass-card p-6">
            {historico.length === 0 ? (
              <div className="text-center text-textMuted py-4">Nenhum registro histórico encontrado.</div>
            ) : (
              <div className="relative border-l-2 border-borderLight/50 ml-3 space-y-6">
                {historico.map((t, idx) => {
                  const isRetorno = t.status === "CONCLUIDO" && t.dataRetorno;
                  const dateToDisplay = isRetorno ? t.dataRetorno : t.dataSaida;
                  
                  return (
                    <div key={t.id || idx} className="relative pl-6">
                      {/* Timeline Dot */}
                      <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-surface flex items-center justify-center
                        ${isRetorno ? "bg-emerald-500" : "bg-blue-500"}
                      `}>
                        {isRetorno ? <CheckCircle2 size={10} className="text-white" /> : <Send size={10} className="text-white" />}
                      </div>

                      <div className="bg-surface border border-borderLight rounded-xl p-3 shadow-sm hover:border-borderLight/80 transition-colors">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="font-semibold text-sm text-textMain">{t.item?.equipamento || "Item Excluído"}</div>
                          <div className="text-xs text-textMuted whitespace-nowrap">{formatDateBR(dateToDisplay, isRetorno ? t.updatedAt : t.createdAt)}</div>
                        </div>
                        <div className="text-xs font-mono text-textMuted mb-2">NS: {t.item?.ns || "-"}</div>
                        
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isRetorno ? "bg-emerald-500/10 text-emerald-500" : "bg-blue-500/10 text-blue-500"
                          }`}>
                            {isRetorno ? "Devolvido" : "Entregue"}
                          </span>
                          <span className="text-xs text-textMuted">
                            {isRetorno ? "Retornou ao Estoque" : `Destino: ${t.destino}`}
                          </span>
                        </div>

                        {t.notas && (
                          <div className="mt-2 text-xs text-textMuted bg-black/[0.03] p-2 rounded border border-borderLight/50 italic">
                            "{t.notas}"
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Troca de Equipamento */}
      <SwapModal 
        item={swapItem}
        stockItems={inventory?.items?.filter(i => i.status === "ESTOQUE") || []}
        onClose={() => setSwapItem(null)}
        onConfirm={handleConfirmSwap}
        isSubmitting={isSwapping}
      />
    </div>
  );
}
