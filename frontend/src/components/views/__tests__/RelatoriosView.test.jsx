import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { RelatoriosView } from '../RelatoriosView';

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
  FileText: () => null,
  Download: () => null,
  FileSpreadsheet: () => null,
  Printer: () => null,
  Search: () => null,
  Boxes: () => null,
  Users: () => null,
  CircleDollarSign: () => null,
  PackageCheck: () => null,
  Building2: () => null,
  User: () => null,
  Layers: () => null,
  X: () => null
}));

// Mock jspdf and jspdf-autotable
const mockDocSave = vi.fn();
const mockAutoTable = vi.fn();
vi.mock('jspdf', () => {
  return {
    default: vi.fn().mockImplementation(function() {
      return {
        setFontSize: vi.fn(),
        text: vi.fn(),
        setTextColor: vi.fn(),
        setPage: vi.fn(),
        getNumberOfPages: vi.fn(() => 1),
        save: mockDocSave,
        internal: {
          pageSize: {
            getWidth: () => 297,
            getHeight: () => 210
          }
        }
      };
    })
  };
});

vi.mock('jspdf-autotable', () => ({
  default: (...args) => mockAutoTable(...args)
}));

// Mock xlsx
const mockWriteFile = vi.fn();
const mockJsonToSheet = vi.fn().mockReturnValue({});
const mockBookNew = vi.fn().mockReturnValue({});
const mockBookAppendSheet = vi.fn();
vi.mock('xlsx', () => ({
  utils: {
    json_to_sheet: (...args) => mockJsonToSheet(...args),
    book_new: (...args) => mockBookNew(...args),
    book_append_sheet: (...args) => mockBookAppendSheet(...args)
  },
  writeFile: (...args) => mockWriteFile(...args)
}));

const mockItems = [
  {
    id: 1,
    equipamento: 'Notebook Dell Latitude',
    categoria: 'Notebooks',
    modelo: 'Latitude 3420',
    ns: 'SN-DELL-001',
    status: 'SAÍDA',
    destinatario: 'Ana Souza',
    departamento: 'Financeiro',
    valorCompra: 4500,
    nfe: '123456',
    dataSaida: '01/03/2026'
  },
  {
    id: 2,
    equipamento: 'Monitor Dell 24',
    categoria: 'Monitores',
    modelo: 'P2422H',
    ns: 'SN-MON-002',
    status: 'ESTOQUE',
    destinatario: null,
    departamento: null,
    valorCompra: 1200,
    nfe: '654321',
    dataSaida: null
  },
  {
    id: 3,
    equipamento: 'Impressora Brother Laser',
    categoria: 'Impressoras', // Deve ser IGNORADA/EXCLUÍDA do controle
    modelo: 'HL-L1234',
    ns: 'SN-IMP-999',
    status: 'SAÍDA',
    destinatario: 'Recepção',
    departamento: 'Geral',
    valorCompra: 2000,
    nfe: '999999'
  }
];

describe('RelatoriosView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('excludes printers from the report and calculates KPIs correctly', () => {
    render(<RelatoriosView items={mockItems} />);

    // Deve exibir Notebook e Monitor
    expect(screen.getByText('Notebook Dell Latitude')).toBeInTheDocument();
    expect(screen.getByText('Monitor Dell 24')).toBeInTheDocument();

    // NÃO deve exibir Impressora (pois é alugada)
    expect(screen.queryByText('Impressora Brother Laser')).not.toBeInTheDocument();

    // Total de Ativos deve ser 2 (e não 3)
    expect(screen.getByText('2 ativos')).toBeInTheDocument();
  });

  it('filters items by status (Estoque vs Campo)', async () => {
    const user = userEvent.setup();
    render(<RelatoriosView items={mockItems} />);

    // Selecionar filtro de "Em Estoque"
    const statusSelect = screen.getByLabelText(/status/i);
    await user.selectOptions(statusSelect, 'ESTOQUE');

    // Monitor em estoque deve estar visível
    expect(screen.getByText('Monitor Dell 24')).toBeInTheDocument();
    // Notebook em saída NÃO deve estar visível
    expect(screen.queryByText('Notebook Dell Latitude')).not.toBeInTheDocument();
  });

  it('groups field assets by collaborator and department', async () => {
    const user = userEvent.setup();
    render(<RelatoriosView items={mockItems} />);

    const colabTab = screen.getByRole('button', { name: /por colaborador & setor/i });
    await user.click(colabTab);

    // Deve exibir Ana Souza e esconder o item em estoque
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('Notebook Dell Latitude')).toBeInTheDocument();
    expect(screen.queryByText('Monitor Dell 24')).not.toBeInTheDocument();
  });

  it('exports filtered list to PDF when button is clicked', async () => {
    const user = userEvent.setup();
    render(<RelatoriosView items={mockItems} />);

    const pdfButton = screen.getByRole('button', { name: /exportar pdf/i });
    await user.click(pdfButton);

    expect(mockAutoTable).toHaveBeenCalled();
    expect(mockDocSave).toHaveBeenCalled();
  });

  it('exports filtered list to Excel when button is clicked', async () => {
    const user = userEvent.setup();
    render(<RelatoriosView items={mockItems} />);

    const excelButton = screen.getByRole('button', { name: /exportar excel/i });
    await user.click(excelButton);

    expect(mockJsonToSheet).toHaveBeenCalled();
    expect(mockWriteFile).toHaveBeenCalled();
    // Deve incluir aba de inventário e resumo por colaborador
    expect(mockBookAppendSheet).toHaveBeenCalledTimes(2);
  });
});
