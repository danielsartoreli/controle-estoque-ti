import { describe, it, expect, vi } from 'vitest';
import { executarTrocaEquipamento } from '../swapService';

describe('swapService', () => {
  it('deve realizar a troca de equipamento com sucesso', async () => {
    const currentItem = {
      id: 'item-dell-1',
      equipamento: 'Notebook Dell Pro',
      modelo: 'Dell Pro Core 5',
      ns: 'SN-DEMO-DL-001',
      status: 'SAÍDA',
      destinatario: 'Carlos Mendes',
      departamento: 'Ecommerce',
      dataSaida: '02/04/2026'
    };

    const newItem = {
      id: 'item-lenovo-2',
      equipamento: 'Notebook Lenovo V15 G4',
      modelo: 'Lenovo V15',
      ns: 'SN-DEMO-LV-002',
      status: 'ESTOQUE',
      destinatario: null,
      departamento: null,
      dataSaida: null
    };

    const activeTransfer = {
      id: 'transf-1',
      itemId: 'item-dell-1',
      status: 'ATIVO',
      responsavel: 'Carlos Mendes',
      destino: 'Ecommerce',
      dataSaida: '02/04/2026'
    };

    const updatedData: Record<string, any> = {};
    const createdTransfers: any[] = [];

    const mockTx = {
      item: {
        findUnique: vi.fn().mockImplementation(({ where }) => {
          if (where.id === 'item-dell-1') return Promise.resolve(currentItem);
          if (where.id === 'item-lenovo-2') return Promise.resolve(newItem);
          return Promise.resolve(null);
        }),
        update: vi.fn().mockImplementation(({ where, data }) => {
          updatedData[where.id] = data;
          return Promise.resolve({ id: where.id, ...data });
        })
      },
      movimentacao: {
        findFirst: vi.fn().mockResolvedValue(activeTransfer),
        update: vi.fn().mockImplementation(({ where, data }) => {
          updatedData[where.id] = data;
          return Promise.resolve({ id: where.id, ...data });
        }),
        create: vi.fn().mockImplementation(({ data }) => {
          createdTransfers.push(data);
          return Promise.resolve({ id: 'transf-new-1', ...data });
        })
      }
    };

    const mockPrisma = {
      $transaction: vi.fn().mockImplementation(async (callback) => {
        return await callback(mockTx);
      })
    } as any;

    const result = await executarTrocaEquipamento(mockPrisma, {
      currentItemId: 'item-dell-1',
      newItemId: 'item-lenovo-2',
      motivo: 'Notebook cadastrado incorretamente no colaborador',
      dataTroca: '09/11/2026'
    });

    // 1. O item anterior (Dell) foi devolvido para ESTOQUE
    expect(updatedData['item-dell-1']).toEqual({
      status: 'ESTOQUE',
      destinatario: null,
      departamento: null,
      dataSaida: null
    });

    // 2. A transferência anterior foi finalizada
    expect(updatedData['transf-1'].status).toBe('FINALIZADO');
    expect(updatedData['transf-1'].dataRetorno).toBe('09/11/2026');

    // 3. O novo item (Lenovo) foi entregue para Carlos Mendes
    expect(updatedData['item-lenovo-2']).toEqual({
      status: 'SAÍDA',
      destinatario: 'Carlos Mendes',
      departamento: 'Ecommerce',
      dataSaida: '09/11/2026'
    });

    // 4. Nova movimentação criada para o novo item
    expect(createdTransfers.length).toBe(1);
    expect(createdTransfers[0].itemId).toBe('item-lenovo-2');
    expect(createdTransfers[0].responsavel).toBe('Carlos Mendes');
    expect(createdTransfers[0].status).toBe('ATIVO');

    // 5. Retorno do serviço
    expect(result.colaborador).toBe('Carlos Mendes');
    expect(result.departamento).toBe('Ecommerce');
  });

  it('deve rejeitar se o novo item não estiver em estoque', async () => {
    const currentItem = {
      id: 'item-1',
      status: 'SAÍDA',
      destinatario: 'João'
    };
    const newItem = {
      id: 'item-2',
      status: 'SAÍDA', // Not in stock!
      destinatario: 'Maria'
    };

    const mockTx = {
      item: {
        findUnique: vi.fn().mockImplementation(({ where }) => {
          if (where.id === 'item-1') return Promise.resolve(currentItem);
          if (where.id === 'item-2') return Promise.resolve(newItem);
          return Promise.resolve(null);
        })
      }
    };

    const mockPrisma = {
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockTx))
    } as any;

    await expect(
      executarTrocaEquipamento(mockPrisma, {
        currentItemId: 'item-1',
        newItemId: 'item-2'
      })
    ).rejects.toThrow('O novo equipamento selecionado não está mais disponível em estoque.');
  });
});
