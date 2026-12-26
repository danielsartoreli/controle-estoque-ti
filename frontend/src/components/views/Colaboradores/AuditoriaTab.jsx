import React, { useState, useMemo } from "react";
import { Search, Send, Clock, User, MapPin, Tag, ChevronDown, ChevronRight, Layers, Edit, Trash2, RotateCcw } from "lucide-react";
import { EditTransferModal } from "../../ui/Modals";
import { parseDateString, formatDateBR } from "../../../utils/dateUtils";

export function AuditoriaTab({ transfers }) {
  const [searchQ, setSearchQ] = useState("");
  const [expandedGroups, setExpandedGroups] = useState(new Set());
  const [editModal, setEditModal] = useState(null);

  const filtered = transfers.filter(t => {
    const q = searchQ.toLowerCase();
    const equipamento = t.item?.equipamento?.toLowerCase() || "";
    const ns = t.item?.ns?.toLowerCase() || "";
    const responsavel = t.responsavel?.toLowerCase() || "";
    const destino = t.destino?.toLowerCase() || "";
    return equipamento.includes(q) || ns.includes(q) || responsavel.includes(q) || destino.includes(q);
  });

  const groupedTransfers = useMemo(() => {
    const groups = filtered.reduce((acc, t) => {
      const equip = t.item?.equipamento || "Desconhecido";
      const key = `${equip}|${t.status}|${t.destino}|${t.responsavel}|${t.dataSaida}`;
      if (!acc[key]) {
        acc[key] = {
          key,
          equipamento: equip,
          status: t.status,
          destino: t.destino,
          responsavel: t.responsavel,
          dataSaida: t.dataSaida,
          dataRetorno: t.dataRetorno,
          notas: t.notas,
          items: [],
          count: 0
        };
      }
      acc[key].items.push(t);
      acc[key].count += 1;
      return acc;
    }, {});
    
    return Object.values(groups).sort((a, b) => {
      const dateA = parseDateString(a.dataRetorno || a.dataSaida);
      const dateB = parseDateString(b.dataRetorno || b.dataSaida);
      return dateB.getTime() - dateA.getTime();
    });
  }, [filtered]);

  const toggleGroup = (key) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const getStatusBadge = (status) => {
    if (status === "ATIVO") return <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 font-semibold text-[10px]">Saída</span>;
    if (status === "CONCLUIDO") return <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 font-semibold text-[10px]">Retornado</span>;
    return <span className="px-2 py-0.5 rounded-full bg-gray-500/10 text-gray-500 font-semibold text-[10px]">{status}</span>;
  };

  const renderGroupRow = (group) => {
    const isExpanded = expandedGroups.has(group.key);
    return (
      <React.Fragment key={group.key}>
        <tr 
          onClick={() => toggleGroup(group.key)}
          className="hover:bg-surfaceHover/50 transition-colors cursor-pointer group/row border-b border-borderLight/30"
        >
          <td className="px-4 py-3 align-middle">
            <div className="flex items-center gap-2">
              <button className="text-textMuted group-hover/row:text-textMain transition-colors">
                {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center shrink-0 text-brand">
                  <Send size={14} />
                </div>
                <div>
                  <div className="font-semibold text-textMain">{group.equipamento}</div>
                  <div className="text-xs text-textMuted flex items-center gap-1 mt-0.5">
                    <Layers size={12} /> {group.count} {group.count === 1 ? 'item' : 'itens'}
                  </div>
                </div>
              </div>
            </div>
          </td>
          <td className="px-4 py-3 align-middle">
            <div className="flex items-center gap-1.5 text-textMuted">
              <User size={14} /> {group.responsavel || "-"}
            </div>
          </td>
          <td className="px-4 py-3 align-middle">
            <div className="flex items-center gap-1.5 text-textMuted">
              <MapPin size={14} /> {group.destino || "-"}
            </div>
          </td>
          <td className="px-4 py-3 align-middle">
            {getStatusBadge(group.status)}
          </td>
          <td className="px-4 py-3 align-middle">
            <div className="flex flex-col gap-1 text-xs">
              <div className="flex items-center gap-1 text-textMuted"><Clock size={12} /> Saída: {formatDateBR(group.dataSaida, group.items[0]?.createdAt)}</div>
              {group.dataRetorno && <div className="flex items-center gap-1 text-emerald-500"><Clock size={12} /> Retorno: {formatDateBR(group.dataRetorno, group.items[0]?.updatedAt)}</div>}
            </div>
          </td>
        </tr>
        {isExpanded && (
          <tr className="border-b border-borderLight/30 bg-surfaceHover/10">
            <td colSpan="5" className="p-0">
              <div className="px-4 py-3 pl-14">
                <table className="w-full text-left text-xs text-textMuted">
                  <thead>
                    <tr className="border-b border-borderLight/50">
                      <th className="pb-2 font-medium">Equipamento</th>
                      <th className="pb-2 font-medium">NS</th>
                      <th className="pb-2 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderLight/50">
                    {group.items.map(t => (
                      <tr key={t.id} className="hover:bg-surface transition-colors">
                        <td className="py-2 text-textMain">{t.item?.equipamento || "-"}</td>
                        <td className="py-2 font-mono">{t.item?.ns || "-"}</td>
                        <td className="py-2 text-right">
                          <button 
                            onClick={(e) => { e.stopPropagation(); setEditModal(t); }}
                            className="p-1 text-blue-500 hover:bg-blue-500/10 rounded transition-colors"
                            title="Editar Movimentação"
                          >
                            <Edit size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        )}
      </React.Fragment>
    );
  };

  const renderSingleRow = (t) => {
    return (
      <tr key={t.id} className="hover:bg-surfaceHover/50 transition-colors group/row border-b border-borderLight/30">
        <td className="px-4 py-3 align-middle pl-10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center shrink-0 text-brand">
              <Send size={14} />
            </div>
            <div>
              <div className="font-semibold text-textMain truncate max-w-[200px]" title={t.item?.equipamento}>{t.item?.equipamento || "Desconhecido"}</div>
              <div className="text-xs text-textMuted font-mono mt-0.5 truncate max-w-[200px]" title={`NS: ${t.item?.ns}`}>NS: {t.item?.ns || "-"}</div>
            </div>
          </div>
        </td>
        <td className="px-4 py-3 align-middle">
          <div className="flex items-center gap-1.5 text-textMuted truncate max-w-[150px]" title={t.responsavel}>
            <User size={14} /> {t.responsavel || "-"}
          </div>
        </td>
        <td className="px-4 py-3 align-middle">
          <div className="flex items-center gap-1.5 text-textMuted truncate max-w-[150px]" title={t.destino}>
            <MapPin size={14} /> {t.destino || "-"}
          </div>
        </td>
        <td className="px-4 py-3 align-middle">
          <div className="flex items-center gap-2">
            {getStatusBadge(t.status)}
            {t.notas && (
              <span className="text-xs text-textMuted bg-surfaceHover px-2 py-1 rounded truncate max-w-[100px]" title={t.notas}>
                📝 {t.notas}
              </span>
            )}
          </div>
        </td>
        <td className="px-4 py-3 align-middle">
          <div className="flex flex-col gap-1 text-xs">
            <div className="flex items-center gap-1 text-textMuted"><Clock size={12} /> Saída: {formatDateBR(t.dataSaida, t.createdAt)}</div>
            {t.dataRetorno && <div className="flex items-center gap-1 text-emerald-500"><Clock size={12} /> Retorno: {formatDateBR(t.dataRetorno, t.updatedAt)}</div>}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex w-full md:w-auto items-center gap-3">
        <div className="relative flex-1 md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={18} />
          <input 
            type="text" 
            placeholder="Buscar..."
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
            className="w-full bg-surface border border-borderLight rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-textMain"
          />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-textMain">
            <thead className="bg-surfaceHover/50 text-textMuted uppercase text-xs font-semibold border-b border-borderLight">
              <tr>
                <th className="px-4 py-3">Equipamento</th>
                <th className="px-4 py-3">Responsável</th>
                <th className="px-4 py-3">Destino</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Datas</th>
              </tr>
            </thead>
            <tbody>
              {groupedTransfers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-textMuted">
                    Nenhuma movimentação encontrada.
                  </td>
                </tr>
              ) : (
                groupedTransfers.map(group => {
                  if (group.count === 1) {
                    return renderSingleRow(group.items[0]);
                  }
                  return renderGroupRow(group);
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
