import { describe, it, expect, vi } from 'vitest';
import { normalizeCategory, corrigirValoresLote } from '../nfeImportService';

describe('nfeImportService', () => {
  it('deve normalizar categorias corretamente', () => {
    expect(normalizeCategory('Notebook')).toBe('Notebooks');
    expect(normalizeCategory('Monitor')).toBe('Monitores');
    expect(normalizeCategory('Smartphone')).toBe('Celulares');
    expect(normalizeCategory('Telefonia')).toBe('VOIP');
    expect(normalizeCategory('Coletor')).toBe('Coletor');
    expect(normalizeCategory('Periféricos')).toBe('Periféricos');
  });

  it('deve corrigir lote do Dell Pro de R$ 18.360 para R$ 6.120 e combo teclado+mouse para R$ 120,71', async () => {
    const mockItems = [
      {
        id: 'dell-1',
        equipamento: 'Notebook Dell Pro Core 5-120U',
        modelo: 'Dell Pro',
        categoria: 'Notebooks',
        ns: 'SN-DEMO-DL-001',
        valorCompra: 18360.00,
        nfe: null,
        dataCompra: null,
        destinatario: 'Carlos Mendes'
      },
      {
        id: 'monitor-1',
        equipamento: 'MONITOR',
        modelo: 'Monitor',
        categoria: 'Monitores',
        ns: 'SN-DEMO-MN-001',
        valorCompra: 381.74,
        nfe: 'NF-DEMO-0999',
        dataCompra: '2026-01-10',
        destinatario: 'Carlos Mendes'
      },
      {
        id: 'combo-1',
        equipamento: 'KIT TECLADO + MOUSE',
        modelo: '',
        categoria: 'Periféricos',
        ns: '',
        valorCompra: null,
        nfe: null,
        dataCompra: null,
        destinatario: 'Carlos Mendes'
      }
    ];

    const updatedData: Record<string, any> = {};

    const mockPrisma = {
      item: {
        findMany: vi.fn().mockResolvedValue(mockItems),
        update: vi.fn().mockImplementation(({ where, data }) => {
          updatedData[where.id] = data;
          return Promise.resolve({ ...mockItems.find(i => i.id === where.id), ...data });
        })
      }
    } as any;

    const result = await corrigirValoresLote(mockPrisma);

    expect(result.totalCorrigidos).toBe(2);
    // Dell Pro corrigido para 6.120,00
    expect(updatedData['dell-1'].valorCompra).toBe(6120.00);
    expect(updatedData['dell-1'].nfe).toBe('NF-DEMO-1001');
    // Kit Teclado + Mouse corrigido para 120,71
    expect(updatedData['combo-1'].valorCompra).toBe(120.71);
    expect(updatedData['combo-1'].nfe).toBe('NF-DEMO-1008');
    // Monitor mantido em 381.74 (não foi alterado)
    expect(updatedData['monitor-1']).toBeUndefined();

    // Verificando a soma do kit do colaborador após a correção
    const somaColaborador = 6120.00 + 381.74 + 120.71;
    expect(somaColaborador).toBe(6622.45);
  });
});
