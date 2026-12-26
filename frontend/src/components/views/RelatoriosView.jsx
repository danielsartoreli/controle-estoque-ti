import { useState, useMemo } from "react";
import { 
  Download, 
  FileSpreadsheet, 
  Printer as PrintIcon, 
  Search, 
  Boxes, 
  Users, 
  CircleDollarSign, 
  PackageCheck,
  Building2,
  User,
  Layers,
  X
} from "lucide-react";
import { CAT_COLORS } from "../../hooks/useInventory";
import { formatDateBR } from "../../utils/dateUtils";

export function RelatoriosView({ items = [], inventory }) {
  // 1. Excluir impressoras alugadas do controle patrimonial
  const baseItems = useMemo(() => {
    return (items || []).filter(item => item.categoria !== "Impressoras");
  }, [items]);

  // Estados dos Filtros
  const [activeTab, setActiveTab] = useState("todos"); // "todos", "estoque", "campo", "colaboradores"
  const [searchQ, setSearchQ] = useState("");
  const [filterCat, setFilterCat] = useState("TODAS");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [filterDept, setFilterDept] = useState("TODOS");
  const [isExporting, setIsExporting] = useState(null); // "pdf" | "excel" | null

  // Lista única de categorias e departamentos disponíveis (sem Impressoras)
  const categories = useMemo(() => {
    const set = new Set(baseItems.map(i => i.categoria).filter(Boolean));
    return ["TODAS", ...Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [baseItems]);

  const departments = useMemo(() => {
    const set = new Set(baseItems.map(i => i.departamento).filter(Boolean));
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [baseItems]);

  // Itens Filtrados
  const filteredItems = useMemo(() => {
    return baseItems.filter(item => {
      // Filtro por Tab rápida
      if (activeTab === "estoque" && item.status !== "ESTOQUE") return false;
      if ((activeTab === "campo" || activeTab === "colaboradores") && item.status !== "SAÍDA") return false;

      // Filtro de Status do select
      if (filterStatus !== "TODOS" && item.status !== filterStatus) return false;

      // Filtro de Categoria
      if (filterCat !== "TODAS" && item.categoria !== filterCat) return false;

      // Filtro de Departamento
      if (filterDept !== "TODOS" && item.departamento !== filterDept) return false;

      // Busca textual
      if (searchQ.trim()) {
        const query = searchQ.toLowerCase();
        const matchEquip = (item.equipamento || "").toLowerCase().includes(query);
        const matchModel = (item.modelo || "").toLowerCase().includes(query);
        const matchNs = (item.ns || "").toLowerCase().includes(query);
        const matchDest = (item.destinatario || "").toLowerCase().includes(query);
        const matchDept = (item.departamento || "").toLowerCase().includes(query);
        const matchNfe = (item.nfe || "").toLowerCase().includes(query);
        if (!matchEquip && !matchModel && !matchNs && !matchDest && !matchDept && !matchNfe) {
          return false;
        }
      }

      return true;
    });
  }, [baseItems, activeTab, filterStatus, filterCat, filterDept, searchQ]);

  // Agrupamento por Colaborador & Setor (para a aba "colaboradores")
  const groupedByCollaborator = useMemo(() => {
    const groupsMap = new Map();

    filteredItems
      .filter(item => item.status === "SAÍDA")
      .forEach(item => {
        const nome = (item.destinatario || "Sem Responsável").trim();
        const dept = (item.departamento || "Sem Setor").trim();
        const key = `${nome.toLowerCase()}||${dept.toLowerCase()}`;

        if (!groupsMap.has(key)) {
          groupsMap.set(key, {
            key,
            nome,
            departamento: dept,
            items: [],
            totalValor: 0
          });
        }

        const existing = groupsMap.get(key);
        const val = Number(item.valorCompra) || 0;
        groupsMap.set(key, {
          ...existing,
          items: [...existing.items, item],
          totalValor: existing.totalValor + val
        });
      });

    return Array.from(groupsMap.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [filteredItems]);

  // KPIs dos Itens Filtrados
  const kpis = useMemo(() => {
    let estoqueCount = 0;
    let estoqueValor = 0;
    let campoCount = 0;
    let campoValor = 0;
    let totalValor = 0;

    filteredItems.forEach(item => {
      const val = Number(item.valorCompra) || 0;
      totalValor += val;
      if (item.status === "ESTOQUE") {
        estoqueCount++;
        estoqueValor += val;
      } else if (item.status === "SAÍDA") {
        campoCount++;
        campoValor += val;
      }
    });

    return {
      total: filteredItems.length,
      totalValor,
      estoqueCount,
      estoqueValor,
      campoCount,
      campoValor
    };
  }, [filteredItems]);

  const formatBRL = (val) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val || 0);
  };

  const getStatusLabel = (status) => {
    if (status === "ESTOQUE") return "Em Estoque";
    if (status === "SAÍDA") return "Em Campo";
    return status || "—";
  };

  const getTabTitle = () => {
    if (activeTab === "estoque") return "Almoxarifado / Estoque Disponível";
    if (activeTab === "campo") return "Ativos em Campo (Lista Geral)";
    if (activeTab === "colaboradores") return "Ativos em Campo por Colaborador & Setor";
    return "Geral (Estoque + Campo)";
  };

  const hasActiveFilters = searchQ.trim() !== "" || filterCat !== "TODAS" || filterStatus !== "TODOS" || filterDept !== "TODOS" || activeTab !== "todos";

  const clearFilters = () => {
    setActiveTab("todos");
    setSearchQ("");
    setFilterCat("TODAS");
    setFilterStatus("TODOS");
    setFilterDept("TODOS");
  };

  // Exportação para PDF (importação dinâmica para otimizar bundle)
  const handleExportPDF = async () => {
    try {
      setIsExporting("pdf");
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const todayStr = new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

      // Cabeçalho da Empresa
      doc.setFontSize(15);
      doc.setTextColor(30, 41, 59);
      doc.text("STOCKOS — RELATÓRIO CONSOLIDADO DE ATIVOS DE TI", 14, 15);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Visão: ${getTabTitle()}  |  Emissão: ${todayStr}  |  Impressoras alugadas não incluídas`,
        14,
        21
      );

      // Resumo financeiro
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const filterSummary = `Total: ${kpis.total} ativos (${formatBRL(kpis.totalValor)})  |  Estoque: ${kpis.estoqueCount} (${formatBRL(kpis.estoqueValor)})  |  Em Campo: ${kpis.campoCount} (${formatBRL(kpis.campoValor)})`;
      doc.text(filterSummary, 14, 27);

      if (activeTab === "colaboradores") {
        // Relatório agrupado/ordenado por Colaborador e Setor
        const headers = [["Colaborador", "Setor", "Equipamento", "Categoria", "Modelo", "N/S", "Data Saída", "Valor (R$)", "NF-e"]];
        const body = [];

        groupedByCollaborator.forEach(group => {
          group.items.forEach((item, idx) => {
            body.push([
              idx === 0 ? group.nome : "",
              idx === 0 ? group.departamento : "",
              item.equipamento || "—",
              item.categoria || "—",
              item.modelo || "—",
              item.ns || "N/A",
              formatDateBR(item.dataSaida),
              formatBRL(item.valorCompra),
              item.nfe || "—"
            ]);
          });
          // Linha de subtotal por colaborador
          body.push([
            { content: `Subtotal — ${group.nome} (${group.items.length} ${group.items.length === 1 ? "item" : "itens"})`, colSpan: 7, styles: { fontStyle: "bold", fillColor: [241, 245, 249], textColor: [30, 41, 59] } },
            { content: formatBRL(group.totalValor), styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249], textColor: [16, 185, 129] } },
            { content: "", styles: { fillColor: [241, 245, 249] } }
          ]);
        });

        autoTable(doc, {
          head: headers,
          body,
          startY: 31,
          styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
          headStyles: { fillColor: [27, 27, 27], textColor: [255, 255, 255], fontStyle: "bold" },
          columnStyles: {
            0: { fontStyle: "bold" },
            7: { halign: "right", fontStyle: "bold" }
          }
        });
      } else {
        // Tabela Padrão (Geral, Estoque ou Em Campo)
        const tableHeaders = [
          ["Equipamento", "Categoria", "Modelo", "N/S", "Status", "Alocado Para", "Setor", "Data Saída", "Valor (R$)", "NF-e"]
        ];

        const tableData = filteredItems.map(item => [
          item.equipamento || "—",
          item.categoria || "—",
          item.modelo || "—",
          item.ns || "N/A",
          getStatusLabel(item.status),
          item.status === "SAÍDA" ? (item.destinatario || "—") : "—",
          item.status === "SAÍDA" ? (item.departamento || "—") : "—",
          item.status === "SAÍDA" ? formatDateBR(item.dataSaida) : "—",
          item.valorCompra ? formatBRL(item.valorCompra) : "—",
          item.nfe || "—"
        ]);

        autoTable(doc, {
          head: tableHeaders,
          body: tableData,
          startY: 31,
          styles: {
            fontSize: 8,
            cellPadding: 2,
            overflow: "linebreak"
          },
          headStyles: {
            fillColor: [27, 27, 27],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            halign: "left"
          },
          columnStyles: {
            3: { fontStyle: "italic" },
            4: { halign: "center" },
            8: { halign: "right", fontStyle: "bold" }
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252]
          }
        });
      }

      // Rodapé com numeração segura em todas as páginas
      if (typeof doc.getNumberOfPages === "function" && typeof doc.setPage === "function") {
        const pageCount = doc.getNumberOfPages();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        for (let i = 1; i <= pageCount; i++) {
          doc.setPage(i);
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text("StockOS — Sistema de Gestão de Ativos e Inventário", 14, pageHeight - 8);
          doc.text(`Página ${i} de ${pageCount}`, pageWidth - 35, pageHeight - 8);
        }
      }

      const filename = `relatorio_inventario_stockos_${new Date().toISOString().split("T")[0]}.pdf`;
      doc.save(filename);
      inventory?.showToast?.("Relatório PDF gerado com sucesso!");
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      inventory?.showToast?.("Erro ao gerar relatório PDF.", "error");
    } finally {
      setIsExporting(null);
    }
  };

  // Exportação para Excel (.xlsx) com importação dinâmica
  const handleExportExcel = async () => {
    try {
      setIsExporting("excel");
      const { utils, writeFile } = await import("xlsx");

      const sourceList = activeTab === "colaboradores"
        ? groupedByCollaborator.flatMap(g => g.items)
        : filteredItems;

      const rows = sourceList.map(item => ({
        "Equipamento": item.equipamento || "",
        "Categoria": item.categoria || "",
        "Modelo": item.modelo || "",
        "Número de Série (N/S)": item.ns || "",
        "Status": getStatusLabel(item.status),
        "Responsável (Colaborador)": item.status === "SAÍDA" ? (item.destinatario || "") : "",
        "Departamento / Setor": item.status === "SAÍDA" ? (item.departamento || "") : "",
        "Data de Alocação": item.status === "SAÍDA" && item.dataSaida ? formatDateBR(item.dataSaida) : "",
        "Valor de Compra (R$)": Number(item.valorCompra) || 0,
        "Nota Fiscal (NF-e)": item.nfe || "",
        "Data da Compra": item.dataCompra ? formatDateBR(item.dataCompra) : "",
        "Garantia": item.garantia ? formatDateBR(item.garantia) : ""
      }));

      const ws = utils.json_to_sheet(rows);
      ws["!cols"] = [
        { wch: 26 }, // Equipamento
        { wch: 15 }, // Categoria
        { wch: 32 }, // Modelo
        { wch: 24 }, // N/S
        { wch: 14 }, // Status
        { wch: 24 }, // Responsável
        { wch: 18 }, // Departamento
        { wch: 16 }, // Data Alocação
        { wch: 18 }, // Valor
        { wch: 16 }, // NF-e
        { wch: 15 }, // Data Compra
        { wch: 14 }  // Garantia
      ];

      const wb = utils.book_new();
      utils.book_append_sheet(wb, ws, "Inventário TI");

      // Se estiver na visão por Colaborador, adiciona aba resumo por colaborador
      if (groupedByCollaborator.length > 0) {
        const resumoRows = groupedByCollaborator.map(g => ({
          "Colaborador": g.nome,
          "Departamento / Setor": g.departamento,
          "Quantidade de Ativos": g.items.length,
          "Valor Total do Kit (R$)": Number(g.totalValor.toFixed(2))
        }));
        const wsResumo = utils.json_to_sheet(resumoRows);
        wsResumo["!cols"] = [{ wch: 28 }, { wch: 22 }, { wch: 22 }, { wch: 24 }];
        utils.book_append_sheet(wb, wsResumo, "Resumo por Colaborador");
      }

      const filename = `relatorio_inventario_ti_stockos_${new Date().toISOString().split("T")[0]}.xlsx`;
      writeFile(wb, filename);
      inventory?.showToast?.("Planilha Excel exportada com sucesso!");
    } catch (err) {
      console.error("Erro ao gerar Excel:", err);
      inventory?.showToast?.("Erro ao exportar planilha Excel.", "error");
    } finally {
      setIsExporting(null);
    }
  };

  // Impressão nativa limpa
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16">
      {/* Cabeçalho exclusivo para impressão */}
      <div className="hidden print:block pb-4 border-b border-gray-300 mb-4">
        <h1 className="text-xl font-bold text-black">STOCKOS — RELATÓRIO DE INVENTÁRIO DE TI</h1>
        <p className="text-xs text-gray-600 mt-1">
          Visão: {getTabTitle()} | Emissão: {new Date().toLocaleDateString("pt-BR")} | Impressoras alugadas excluídas
        </p>
      </div>

      {/* Cabeçalho da View */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-borderLight print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              Controle Patrimonial (Sem Impressoras Alugadas)
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-textMain mt-1 flex items-center gap-2.5">
            Central de Relatórios
          </h1>
          <p className="text-textMuted mt-0.5 text-sm">
            Consolidação de ativos em estoque e em campo, agrupamento por colaborador e exportação PDF/Excel.
          </p>
        </div>

        {/* Botões de Ação */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <button
            onClick={handleExportPDF}
            disabled={isExporting !== null}
            className="btn-primary flex-1 md:flex-none flex items-center justify-center gap-2 disabled:opacity-60"
            title="Baixar Relatório Formatado em PDF"
          >
            <Download size={16} />
            {isExporting === "pdf" ? "Gerando PDF..." : "Exportar PDF"}
          </button>

          <button
            onClick={handleExportExcel}
            disabled={isExporting !== null}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-all shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-60"
            title="Baixar Planilha em Excel (.xlsx)"
          >
            <FileSpreadsheet size={16} />
            {isExporting === "excel" ? "Gerando Excel..." : "Exportar Excel"}
          </button>

          <button
            onClick={handlePrint}
            className="btn-secondary flex items-center justify-center gap-2 px-3"
            title="Imprimir visualização"
          >
            <PrintIcon size={16} />
          </button>
        </div>
      </header>

      {/* KPI Cards Informativos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Ativos */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-textMuted">Total no Relatório</div>
            <div className="text-2xl font-extrabold text-textMain mt-1">{kpis.total} ativos</div>
            <div className="text-xs text-textMuted mt-0.5">Estoque + Em Campo</div>
          </div>
          <div className="p-3 rounded-xl bg-primary/10 text-primary">
            <Boxes size={22} />
          </div>
        </div>

        {/* Em Estoque */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-textMuted">Disponível em Estoque</div>
            <div className="text-2xl font-extrabold text-blue-500 mt-1">{kpis.estoqueCount} itens</div>
            <div className="text-xs font-semibold text-blue-500/80 mt-0.5">{formatBRL(kpis.estoqueValor)}</div>
          </div>
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
            <PackageCheck size={22} />
          </div>
        </div>

        {/* Em Campo */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-textMuted">Alocado em Campo</div>
            <div className="text-2xl font-extrabold text-indigo-500 mt-1">{kpis.campoCount} itens</div>
            <div className="text-xs font-semibold text-indigo-500/80 mt-0.5">{formatBRL(kpis.campoValor)}</div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500">
            <Users size={22} />
          </div>
        </div>

        {/* Patrimônio Total */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-textMuted">Patrimônio Filtrado</div>
            <div className="text-2xl font-extrabold text-emerald-500 mt-1">{formatBRL(kpis.totalValor)}</div>
            <div className="text-xs text-textMuted mt-0.5">Soma de aquisição</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <CircleDollarSign size={22} />
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Tabs */}
      <div className="glass-card p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderLight pb-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-background rounded-xl border border-borderLight">
            <button
              onClick={() => { setActiveTab("todos"); setFilterStatus("TODOS"); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "todos"
                  ? "bg-primary text-white shadow-sm"
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              Todos (Estoque + Campo)
            </button>
            <button
              onClick={() => { setActiveTab("estoque"); setFilterStatus("ESTOQUE"); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "estoque"
                  ? "bg-primary text-white shadow-sm"
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              Almoxarifado (Estoque)
            </button>
            <button
              onClick={() => { setActiveTab("campo"); setFilterStatus("SAÍDA"); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "campo"
                  ? "bg-primary text-white shadow-sm"
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              Em Campo (Lista)
            </button>
            <button
              onClick={() => { setActiveTab("colaboradores"); setFilterStatus("SAÍDA"); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeTab === "colaboradores"
                  ? "bg-primary text-white shadow-sm"
                  : "text-textMuted hover:text-textMain"
              }`}
            >
              <Users size={14} />
              Por Colaborador & Setor
            </button>
          </div>

          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
              >
                <X size={13} /> Limpar filtros
              </button>
            )}
            <span className="text-xs text-textMuted">
              Exibindo <strong className="text-textMain">{filteredItems.length}</strong> de{" "}
              <strong className="text-textMain">{baseItems.length}</strong> ativos
            </span>
          </div>
        </div>

        {/* Inputs de Filtro */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textMuted" size={16} />
            <input
              type="text"
              placeholder="Buscar equipamento, N/S, colaborador..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="input-modern w-full pl-9 text-xs"
            />
          </div>

          <div>
            <label htmlFor="filter-status" className="sr-only">Status</label>
            <select
              id="filter-status"
              value={filterStatus}
              onChange={(e) => {
                const val = e.target.value;
                setFilterStatus(val);
                if (val === "ESTOQUE") setActiveTab("estoque");
                else if (val === "SAÍDA" && activeTab !== "colaboradores") setActiveTab("campo");
                else if (val === "TODOS" || val === "MANUTENÇÃO") setActiveTab("todos");
              }}
              className="input-modern w-full text-xs cursor-pointer"
            >
              <option value="TODOS">Status: Todos</option>
              <option value="ESTOQUE">Status: Em Estoque</option>
              <option value="SAÍDA">Status: Em Campo (Saída)</option>
              <option value="MANUTENÇÃO">Status: Em Manutenção</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-categoria" className="sr-only">Categoria</label>
            <select
              id="filter-categoria"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="input-modern w-full text-xs cursor-pointer"
            >
              {categories.map(c => (
                <option key={c} value={c}>{c === "TODAS" ? "Categoria: Todas" : c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-departamento" className="sr-only">Departamento</label>
            <select
              id="filter-departamento"
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="input-modern w-full text-xs cursor-pointer"
            >
              {departments.map(d => (
                <option key={d} value={d}>{d === "TODOS" ? "Departamento: Todos" : d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal: Visão Agrupada por Colaborador OR Tabela Geral */}
      {activeTab === "colaboradores" ? (
        <div className="space-y-4">
          {groupedByCollaborator.length === 0 ? (
            <div className="glass-card py-14 text-center text-textMuted">
              <Users className="mx-auto mb-3 opacity-40" size={32} />
              <p className="text-sm font-medium text-textMain">Nenhum ativo em campo encontrado com estes filtros.</p>
            </div>
          ) : (
            groupedByCollaborator.map(group => (
              <div key={group.key} className="glass-card overflow-hidden">
                <div className="px-6 py-4 bg-surfaceHover/60 border-b border-borderLight flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-bold">
                      <User size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-textMain">{group.nome}</h3>
                      <div className="flex items-center gap-2 text-xs text-textMuted">
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={12} /> {group.departamento}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Layers size={12} /> {group.items.length} {group.items.length === 1 ? "ativo" : "ativos"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] uppercase tracking-wider text-textMuted block">Total Alocado</span>
                    <span className="text-base font-extrabold text-emerald-500">{formatBRL(group.totalValor)}</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-background/60 border-b border-borderLight text-textMuted uppercase text-[10px] tracking-wider font-semibold">
                      <tr>
                        <th className="py-2.5 px-6">Equipamento & Modelo</th>
                        <th className="py-2.5 px-4">Categoria</th>
                        <th className="py-2.5 px-4">N/S</th>
                        <th className="py-2.5 px-4">Data Entrega</th>
                        <th className="py-2.5 px-4 text-right">Valor (R$)</th>
                        <th className="py-2.5 px-6 text-center">NF-e</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borderLight/60">
                      {group.items.map((item, idx) => {
                        const catColor = CAT_COLORS[item.categoria] || "#64748b";
                        return (
                          <tr key={item.id || idx} className="hover:bg-surfaceHover/50 transition-colors">
                            <td className="py-3 px-6">
                              <div className="font-semibold text-textMain">{item.equipamento}</div>
                              {item.modelo && <div className="text-[11px] text-textMuted">{item.modelo}</div>}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border border-borderLight bg-surface"
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: catColor }} />
                                {item.categoria}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-textMuted">{item.ns || "—"}</td>
                            <td className="py-3 px-4 text-textMuted">{formatDateBR(item.dataSaida)}</td>
                            <td className="py-3 px-4 text-right font-semibold text-textMain">
                              {item.valorCompra ? formatBRL(item.valorCompra) : "—"}
                            </td>
                            <td className="py-3 px-6 text-center font-mono text-[11px] text-textMuted">
                              {item.nfe || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Tabela Padrão Geral */
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surfaceHover border-b border-borderLight text-textMuted uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Equipamento & Modelo</th>
                  <th className="py-3.5 px-4">Categoria</th>
                  <th className="py-3.5 px-4">N/S</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4">Alocado Para</th>
                  <th className="py-3.5 px-4">Setor</th>
                  <th className="py-3.5 px-4">Data Saída</th>
                  <th className="py-3.5 px-4 text-right">Valor Compra</th>
                  <th className="py-3.5 px-4 text-center">NF-e</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderLight text-textMain">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-textMuted">
                      <p className="text-sm font-medium text-textMain">Nenhum equipamento encontrado com os filtros selecionados.</p>
                      <p className="text-xs mt-1">Experimente limpar a busca ou mudar o filtro de status.</p>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item, idx) => {
                    const catColor = CAT_COLORS[item.categoria] || "#64748b";
                    const isEstoque = item.status === "ESTOQUE";
                    const isSaida = item.status === "SAÍDA";

                    return (
                      <tr key={item.id || idx} className="hover:bg-surfaceHover/60 transition-colors">
                        <td className="py-3 px-4 font-medium">
                          <div className="text-textMain font-semibold">{item.equipamento}</div>
                          {item.modelo && (
                            <div className="text-[11px] text-textMuted line-clamp-1">{item.modelo}</div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold border border-borderLight bg-surface">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: catColor }} />
                            {item.categoria}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-mono text-[11px] text-textMuted">
                          {item.ns || "—"}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${
                            isEstoque
                              ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                              : isSaida
                              ? "bg-indigo-500/10 text-indigo-500 border border-indigo-500/20"
                              : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                          }`}>
                            {getStatusLabel(item.status)}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          {isSaida && item.destinatario ? (
                            <span className="font-medium text-textMain">{item.destinatario}</span>
                          ) : (
                            <span className="text-textMuted">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-textMuted">
                          {isSaida && item.departamento ? (
                            <span className="inline-flex items-center gap-1">
                              <Building2 size={12} />
                              {item.departamento}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="py-3 px-4 text-textMuted">
                          {isSaida ? formatDateBR(item.dataSaida) : "—"}
                        </td>

                        <td className="py-3 px-4 text-right font-semibold text-textMain">
                          {item.valorCompra ? formatBRL(item.valorCompra) : "—"}
                        </td>

                        <td className="py-3 px-4 text-center font-mono text-[11px] text-textMuted">
                          {item.nfe || "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-surfaceHover/50 px-6 py-3 border-t border-borderLight flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-textMuted">
            <div>
              Total exibido: <strong className="text-textMain">{filteredItems.length}</strong> ativos
            </div>
            <div className="font-medium">
              Valor Total Consolidado: <strong className="text-emerald-500 text-sm">{formatBRL(kpis.totalValor)}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
