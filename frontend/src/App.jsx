import { useState, useEffect } from "react";
import { useInventory, today } from "./hooks/useInventory";
import { useAuth } from "./hooks/useAuth";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { MetricsDashboard } from "./components/views/MetricsDashboard";
import { InventoryView } from "./components/views/InventoryView";
import { SettingsView } from "./components/views/SettingsView";
import { ColaboradoresLayout } from "./components/views/Colaboradores/ColaboradoresLayout";
import { RelatoriosView } from "./components/views/RelatoriosView";
import { ImpressorasView } from "./components/views/ImpressorasView";
import { LoginView } from "./components/views/LoginView";
import { ChatDrawer } from "./components/chat/ChatDrawer";
import { AddModal, SaidaModal, EditModal, DeleteModal, BulkSaidaModal, GlobalSaidaModal, EnvioManutencaoModal, RetornoManutencaoModal } from "./components/ui/Modals";

export default function App() {
  const auth = useAuth();
  const inventory = useInventory(auth.currentUser);
  
  const defaultMsg = {role:"assistant",content:"Olá! Sou o Assistente IA do sistema. Posso ajudar na análise de reposição ou detalhar ativos. O que você precisa?"};
  const [chatMsgs, setChatMsgs] = useState([defaultMsg]);

  // -- UI States --
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === "light" ? "dark" : "light");

  const [view, setView] = useState("inventario");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filterCat, setFilterCat] = useState("Todos");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [searchQ, setSearchQ] = useState("");

  // -- Modals States --
  const [saidaModal, setSaidaModal] = useState(null);
  const [saidaForm, setSaidaForm] = useState({destinatario:"",departamento:"",observacao:""});
  const [bulkSaidaModal, setBulkSaidaModal] = useState(false);
  const [bulkSaidaForm, setBulkSaidaForm] = useState({destinatario:"",departamento:"",observacao:""});
  const [selectedItems, setSelectedItems] = useState([]);
  
  const [globalSaidaModal, setGlobalSaidaModal] = useState(false);
  const [globalSaidaForm, setGlobalSaidaForm] = useState({itemId: "", destinatario: "", departamento: "", observacao: "", dataSaida: ""});
  
  const [addModal, setAddModal] = useState(false);
  const [addForm, setAddForm] = useState({equipamento:"",categoria:"Periféricos",modelo:"",ns:"",quantidade:1, valorCompra:"", nfe:"", dataCompra:"", garantia:""});
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({equipamento:"",categoria:"Periféricos",modelo:"",ns:"", valorCompra:"", nfe:"", dataCompra:"", garantia:""});
  const [deleteModal, setDeleteModal] = useState(null);
  
  const [envioManutencaoModal, setEnvioManutencaoModal] = useState(null);
  const [envioManutencaoForm, setEnvioManutencaoForm] = useState({fornecedor:"", defeito:"", dataEnvio: new Date().toISOString().split('T')[0], previsaoRetorno:""});
  
  const [retornoManutencaoModal, setRetornoManutencaoModal] = useState(null);
  const [retornoManutencaoForm, setRetornoManutencaoForm] = useState({dataRetorno: new Date().toISOString().split('T')[0], custo:"", resolvido:true});

  // Derived filtered items for the Inventory view
  const filteredItems = inventory.getFilteredItems(filterCat, filterStatus, searchQ);

  // AI context summary
  const inventarioResume = `Total: ${inventory.total} itens. Em estoque: ${inventory.emEstoque}. Saídas: ${inventory.saidas}.`;

  // Auto-populate edit form when edit modal opens
  useEffect(() => {
    if (editModal) {
      setEditForm({
        equipamento: editModal.equipamento,
        categoria: editModal.categoria,
        modelo: editModal.modelo,
        ns: editModal.ns,
        valorCompra: editModal.valorCompra || "",
        nfe: editModal.nfe || "",
        dataCompra: editModal.dataCompra || "",
        garantia: editModal.garantia || ""
      });
    }
  }, [editModal]);

  if (!auth.currentUser) {
    return (
      <>
        <LoginView auth={auth} />
        {/* Global Toast Container for Login errors if needed, but LoginView has inline errors */}
      </>
    );
  }

  return (
    <>
      <DashboardLayout 
        view={view} 
        setView={setView} 
        today={today()} 
        drawerOpen={drawerOpen} 
        setDrawerOpen={setDrawerOpen}
        theme={theme}
        toggleTheme={toggleTheme}
        auth={auth}
      >
        {view === "dashboard" && (
          <MetricsDashboard 
            total={inventory.total}
            emEstoque={inventory.emEstoque}
            saidas={inventory.saidas}
            emManutencao={inventory.emManutencao}
            custoManutencao={inventory.custoManutencao}
            valorTotalInventario={inventory.valorTotalInventario}
            valorEmEstoque={inventory.valorEmEstoque}
            valorEmSaida={inventory.valorEmSaida}
            valorEmManutencao={inventory.valorEmManutencao}
            byCat={inventory.byCat}
            byCatFinanceiro={inventory.byCatFinanceiro}
            byDeptFinanceiro={inventory.byDeptFinanceiro}
            colaboradoresAtivosCount={inventory.colaboradoresAtivosCount}
            mediaPorColaborador={inventory.mediaPorColaborador}
            equipDistribution={inventory.equipDistribution}
            setFilterCat={setFilterCat}
            setView={setView}
            showToast={inventory.showToast}
          />
        )}
        
        {view === "inventario" && (
          <InventoryView 
            items={filteredItems.filter(i => i.categoria !== "Impressoras")}
            searchQ={searchQ} setSearchQ={setSearchQ}
            filterCat={filterCat} setFilterCat={setFilterCat}
            filterStatus={filterStatus} setFilterStatus={setFilterStatus}
            setAddModal={setAddModal}
            setSaidaModal={setSaidaModal}
            devolverItem={inventory.devolverItem}
            setEditModal={setEditModal}
            setDeleteModal={setDeleteModal}
            setEnvioManutencaoModal={setEnvioManutencaoModal}
            setRetornoManutencaoModal={setRetornoManutencaoModal}
            selectedItems={selectedItems}
            setSelectedItems={setSelectedItems}
            setBulkSaidaModal={setBulkSaidaModal}
            auth={auth}
          />
        )}

        {view === 'colaboradores' && (
          <ColaboradoresLayout 
            items={inventory.items} 
            inventory={inventory} 
            setGlobalSaidaModal={setGlobalSaidaModal}
          />
        )}

        {view === 'relatorios' && (
          <RelatoriosView items={inventory.items} inventory={inventory} />
        )}

        {view === 'impressoras' && (
          <ImpressorasView items={inventory.items} inventory={inventory} />
        )}

        {view === "configuracoes" && (
          <SettingsView 
            apiKey={inventory.apiKey}
            aiModel={inventory.aiModel}
            saveSettings={inventory.saveSettings}
            showToast={inventory.showToast}
            auth={auth}
            inventory={inventory}
          />
        )}
      </DashboardLayout>

      <ChatDrawer 
        isOpen={drawerOpen} 
        onClose={() => setDrawerOpen(false)}
        chatMsgs={chatMsgs}
        setChatMsgs={setChatMsgs}
        apiKey={inventory.apiKey}
        aiModel={inventory.aiModel}
        inventarioResume={inventarioResume}
        rawItems={inventory.items}
      />

      <SaidaModal 
        modal={saidaModal} form={saidaForm} setForm={setSaidaForm}
        onClose={() => setSaidaModal(null)}
        onConfirm={() => inventory.registrarSaida(saidaModal, saidaForm, setSaidaModal, setSaidaForm)}
      />

      <GlobalSaidaModal
        open={globalSaidaModal} form={globalSaidaForm} setForm={setGlobalSaidaForm}
        items={inventory.items}
        onClose={() => setGlobalSaidaModal(false)}
        onConfirm={() => inventory.registrarSaidaGlobal(globalSaidaForm, setGlobalSaidaModal, setGlobalSaidaForm)}
      />

      <BulkSaidaModal 
        open={bulkSaidaModal} 
        selectedIds={selectedItems}
        form={bulkSaidaForm} setForm={setBulkSaidaForm}
        onClose={() => setBulkSaidaModal(false)}
        onConfirm={() => {
          inventory.registrarSaidaLote(selectedItems, bulkSaidaForm, () => {
            setBulkSaidaModal(false);
            setSelectedItems([]);
            setBulkSaidaForm({destinatario:"",departamento:"",observacao:""});
          });
        }}
      />

      <AddModal 
        open={addModal} form={addForm} setForm={setAddForm}
        onClose={() => setAddModal(false)}
        onConfirm={() => inventory.adicionarItem(addForm, setAddModal, setAddForm)}
      />

      <EditModal 
        modal={editModal} form={editForm} setForm={setEditForm}
        onClose={() => setEditModal(null)}
        onConfirm={() => inventory.salvarEdicao(editModal, editForm, setEditModal)}
      />

      <DeleteModal 
        modal={deleteModal}
        onClose={() => setDeleteModal(null)}
        onConfirm={() => {
          inventory.deletarItem(deleteModal.id);
          setDeleteModal(null);
        }}
      />

      <EnvioManutencaoModal
        modal={envioManutencaoModal} form={envioManutencaoForm} setForm={setEnvioManutencaoForm}
        onClose={() => setEnvioManutencaoModal(null)}
        onConfirm={() => inventory.enviarParaManutencao(envioManutencaoModal, envioManutencaoForm, setEnvioManutencaoModal, setEnvioManutencaoForm)}
      />

      <RetornoManutencaoModal
        modal={retornoManutencaoModal} form={retornoManutencaoForm} setForm={setRetornoManutencaoForm}
        onClose={() => setRetornoManutencaoModal(null)}
        onConfirm={() => inventory.retornarManutencao(retornoManutencaoModal, retornoManutencaoForm, setRetornoManutencaoModal, setRetornoManutencaoForm)}
      />

      {/* Global Toast Container */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 z-[200]">
        {inventory.toasts.map(t => (
          <div key={t.id} className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center gap-3 shadow-[0_10px_25px_rgba(0,0,0,0.5)] animate-in slide-in-from-right-4 duration-300 ${
            t.type === "success" 
              ? "bg-emerald-950/90 border border-emerald-500 text-emerald-400" 
              : "bg-rose-950/90 border border-rose-500 text-rose-400"
          }`}>
            <span>{t.type === "success" ? "✓" : "!"}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </>
  );
}
