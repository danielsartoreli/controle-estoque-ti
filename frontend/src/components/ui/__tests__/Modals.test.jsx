import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddModal, SwapModal } from '../Modals';

vi.mock('lucide-react', () => ({
  AlertTriangle: () => null,
  LogOut: () => null,
  Save: () => null,
  Wrench: () => null,
  X: () => null,
  ArrowLeftRight: () => null,
  ArrowDown: () => null,
  Search: () => null,
  Check: () => null,
  Layers: () => null,
  RotateCcw: () => null,
  Box: () => null
}));

const createInitialForm = (categoria) => ({
  equipamento: 'KIT TECLADO + MOUSE',
  categoria,
  modelo: 'LENOVO',
  ns: '',
  quantidade: 10
});

function AddModalHarness({ categoria, onConfirm }) {
  return (
    <AddModal
      open
      form={createInitialForm(categoria)}
      setForm={vi.fn()}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />
  );
}

describe('AddModal', () => {
  it('does not show or require a serial number for peripherals', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(<AddModalHarness categoria="Periféricos" onConfirm={onConfirm} />);

    expect(screen.queryByLabelText(/n[ºo] série/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /salvar/i }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('shows and requires a serial number for non-peripheral assets', () => {
    const onConfirm = vi.fn();

    render(<AddModalHarness categoria="Notebooks" onConfirm={onConfirm} />);

    expect(screen.getByLabelText(/n[ºo] série/i)).toBeRequired();
  });

  it('includes Coletor in the category options and requires a serial number', () => {
    const onConfirm = vi.fn();

    render(<AddModalHarness categoria="Coletor" onConfirm={onConfirm} />);

    expect(screen.getByRole('option', { name: 'Coletor' })).toBeInTheDocument();
    expect(screen.getByLabelText(/n[ºo] série/i)).toBeRequired();
  });
});

describe('SwapModal', () => {
  it('permite selecionar um equipamento do estoque e confirmar a troca', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    const currentItem = {
      id: 'item-dell-1',
      equipamento: 'Notebook Dell Pro',
      modelo: 'Dell Pro',
      ns: 'SN-DEMO-DL-001',
      categoria: 'Notebooks',
      valorCompra: 6120,
      destinatario: 'Carlos Mendes'
    };

    const stockItems = [
      {
        id: 'item-lenovo-stock',
        equipamento: 'Notebook Lenovo V15 G4',
        modelo: 'V15 G4',
        ns: 'SN-DEMO-LV-002',
        categoria: 'Notebooks',
        status: 'ESTOQUE',
        valorCompra: 4400.90,
        nfe: 'NF-DEMO-1002'
      }
    ];

    render(
      <SwapModal 
        item={currentItem}
        stockItems={stockItems}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    // Verifica se exibe o item atual
    expect(screen.getByText('Notebook Dell Pro')).toBeInTheDocument();
    expect(screen.getByText(/SN-DEMO-DL-001/)).toBeInTheDocument();

    // Verifica se lista o item do estoque
    expect(screen.getByText('Notebook Lenovo V15 G4')).toBeInTheDocument();
    expect(screen.getByText(/SN-DEMO-LV-002/)).toBeInTheDocument();

    // Clica no item do estoque para selecionar
    await user.click(screen.getByText('Notebook Lenovo V15 G4'));

    // Clica em Confirmar Troca
    const confirmBtn = screen.getByRole('button', { name: /confirmar troca/i });
    expect(confirmBtn).not.toBeDisabled();
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      currentItemId: 'item-dell-1',
      newItemId: 'item-lenovo-stock'
    }));
  });
});
