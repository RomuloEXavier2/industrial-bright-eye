import { describe, it, expect } from 'vitest';
import {
  computePlantOEE,
  oeeColor,
  oeeColorHsl,
  type OEEInputs,
} from './useOEE';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const machine = (id: string, overrides: Partial<{ hourly_machine_cost: number; hourly_goal: number }> = {}) => ({
  id,
  hourly_machine_cost: 100,
  hourly_goal: 60,
  ...overrides,
});

const part = (id: string, overrides: Partial<{ material_cost: number; standard_cycle_time_seconds: number }> = {}) => ({
  id,
  material_cost: 5,
  standard_cycle_time_seconds: 60,
  ...overrides,
});

// Date used as "now" for deterministic results.
// Day 7 → workDays = round(7*5/7) = 5 working days.
const NOW = new Date('2026-01-07T20:00:00Z');

const baseInputs = (override: Partial<OEEInputs> = {}): OEEInputs => ({
  apontamentos: [],
  paradas: [],
  machines: [machine('M1')],
  parts: [part('P1')],
  now: NOW,
  ...override,
});

// ---------------------------------------------------------------------------
// 1) Edge case: planta vazia
// ---------------------------------------------------------------------------
describe('computePlantOEE — planta vazia', () => {
  it('retorna valores neutros sem apontamentos nem paradas', () => {
    const r = computePlantOEE(baseInputs());

    expect(r.totalOk).toBe(0);
    expect(r.totalNok).toBe(0);
    expect(r.totalDowntimeMin).toBe(0);
    expect(r.availability).toBe(100); // sem paradas
    expect(r.performance).toBe(0);    // sem produção
    expect(r.quality).toBe(100);       // assume 100% se não há peças
    expect(r.oee).toBe(0);             // 100 * 0 * 100 / 10000 = 0
    expect(r.estimatedRevenue).toBe(0);
    expect(r.estimatedCost).toBe(0);
    expect(r.topDowntimeReason).toBe('None');
    expect(r.machineOEEs).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// 2) Qualidade
// ---------------------------------------------------------------------------
describe('computePlantOEE — qualidade', () => {
  it('100% quando todas as peças são boas', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 100, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
    }));
    expect(r.quality).toBe(100);
    expect(r.totalOk).toBe(100);
    expect(r.totalNok).toBe(0);
  });

  it('80% com 20% de defeitos', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 80, qty_nok: 20,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
    }));
    expect(r.quality).toBe(80);
  });

  it('soma defeitos de múltiplos apontamentos', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [
        { machine_id: 'M1', part_id: 'P1', qty_ok: 50, qty_nok: 5, start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T12:00:00Z' },
        { machine_id: 'M1', part_id: 'P1', qty_ok: 30, qty_nok: 5, start_time: '2026-01-07T13:00:00Z', end_time: '2026-01-07T16:00:00Z' },
      ],
    }));
    expect(r.totalOk).toBe(80);
    expect(r.totalNok).toBe(10);
    // 80 / 90 = 88.888...
    expect(r.quality).toBeCloseTo(88.888, 2);
  });
});

// ---------------------------------------------------------------------------
// 3) Disponibilidade (impacto de paradas)
// ---------------------------------------------------------------------------
describe('computePlantOEE — disponibilidade', () => {
  it('100% sem paradas', () => {
    const r = computePlantOEE(baseInputs());
    expect(r.availability).toBe(100);
  });

  it('reduz proporcionalmente ao tempo de parada', () => {
    // 5 working days * 8h * 60min = 2400 min planejados
    // 240 min de parada → disponibilidade = (2400-240)/2400 = 90%
    const r = computePlantOEE(baseInputs({
      paradas: [{
        machine_id: 'M1',
        reason: 'Quebra',
        start_time: '2026-01-07T08:00:00Z',
        end_time: '2026-01-07T12:00:00Z',
        duration_minutes: 240,
      }],
    }));
    expect(r.availability).toBe(90);
    expect(r.totalDowntimeMin).toBe(240);
    expect(r.topDowntimeReason).toBe('Quebra');
  });

  it('agrupa motivos e identifica o top', () => {
    const r = computePlantOEE(baseInputs({
      paradas: [
        { machine_id: 'M1', reason: 'Setup', start_time: '2026-01-07T08:00:00Z', duration_minutes: 30 },
        { machine_id: 'M1', reason: 'Quebra', start_time: '2026-01-07T10:00:00Z', duration_minutes: 120 },
        { machine_id: 'M1', reason: 'Setup', start_time: '2026-01-07T14:00:00Z', duration_minutes: 20 },
      ],
    }));
    expect(r.topDowntimeReason).toBe('Quebra');
    expect(r.totalDowntimeMin).toBe(170);
  });

  it('calcula duração se duration_minutes não for informado mas houver end_time', () => {
    const r = computePlantOEE(baseInputs({
      paradas: [{
        machine_id: 'M1', reason: 'Quebra',
        start_time: '2026-01-07T10:00:00Z',
        end_time: '2026-01-07T11:30:00Z', // 90 min
      }],
    }));
    expect(r.totalDowntimeMin).toBeCloseTo(90, 1);
  });
});

// ---------------------------------------------------------------------------
// 4) Performance (ciclo padrão vs operating)
// ---------------------------------------------------------------------------
describe('computePlantOEE — performance', () => {
  it('100% quando produção bate o ciclo padrão exato', () => {
    // 5 dias * 8h * 60min = 2400 min planejados; sem paradas → 2400 operating
    // ciclo padrão 60s; 2400 peças teóricas em 2400 min
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 2400, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
    }));
    expect(r.performance).toBe(100);
    expect(r.oee).toBe(100); // 100 * 100 * 100 / 10000
  });

  it('cap em 100% quando produção excede o teórico', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 10000, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
    }));
    expect(r.performance).toBeLessThanOrEqual(100);
    expect(r.performance).toBe(100);
  });

  it('reduz quando produz menos que o ideal', () => {
    // metade do ideal → 50%
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 1200, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
    }));
    expect(r.performance).toBeCloseTo(50, 0);
  });
});

// ---------------------------------------------------------------------------
// 5) OEE composto (Disp × Perf × Qual)
// ---------------------------------------------------------------------------
describe('computePlantOEE — OEE composto', () => {
  it('calcula OEE = Disp × Perf × Qual / 10000', () => {
    // 240 min de parada (10% de impacto) → Disp 90%
    // ~50% da produção ideal → Perf ≈ 50%
    // 90% de qualidade
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 972, qty_nok: 108,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
      paradas: [{
        machine_id: 'M1', reason: 'Quebra',
        start_time: '2026-01-07T08:00:00Z',
        duration_minutes: 240,
      }],
    }));
    const expected = (r.availability * r.performance * r.quality) / 10000;
    expect(r.oee).toBeCloseTo(expected, 5);
  });
});

// ---------------------------------------------------------------------------
// 6) Financeiro
// ---------------------------------------------------------------------------
describe('computePlantOEE — financeiro', () => {
  it('receita = custo material × 2.5 (margem assumida)', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 100, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T16:00:00Z',
      }],
      parts: [part('P1', { material_cost: 10 })],
    }));
    // 100 peças × R$10 = R$1000 de material
    expect(r.estimatedRevenue).toBe(1000 * 2.5);
  });

  it('custo de inatividade = horas paradas × custo/hora', () => {
    const r = computePlantOEE(baseInputs({
      paradas: [{
        machine_id: 'M1', reason: 'Quebra',
        start_time: '2026-01-07T08:00:00Z',
        duration_minutes: 60,
      }],
      machines: [machine('M1', { hourly_machine_cost: 200 })],
    }));
    // 1h × R$200 = R$200
    expect(r.costOfInactivity).toBeCloseTo(200, 2);
  });

  it('custo da máquina considera duração apontada', () => {
    const r = computePlantOEE(baseInputs({
      apontamentos: [{
        machine_id: 'M1', part_id: 'P1', qty_ok: 60, qty_nok: 0,
        start_time: '2026-01-07T08:00:00Z',
        end_time: '2026-01-07T10:00:00Z', // 2h
      }],
      machines: [machine('M1', { hourly_machine_cost: 150 })],
      parts: [part('P1', { material_cost: 5 })],
    }));
    // material: 60 × 5 = 300; máquina: 2h × 150 = 300; total = 600
    expect(r.estimatedCost).toBeCloseTo(600, 2);
  });
});

// ---------------------------------------------------------------------------
// 7) Por máquina
// ---------------------------------------------------------------------------
describe('computePlantOEE — por máquina', () => {
  it('separa OEE por máquina corretamente', () => {
    const r = computePlantOEE(baseInputs({
      machines: [machine('M1'), machine('M2')],
      apontamentos: [
        { machine_id: 'M1', part_id: 'P1', qty_ok: 50, qty_nok: 0, start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T10:00:00Z' },
        { machine_id: 'M2', part_id: 'P1', qty_ok: 30, qty_nok: 5, start_time: '2026-01-07T08:00:00Z', end_time: '2026-01-07T10:00:00Z' },
      ],
    }));
    expect(r.machineOEEs).toHaveLength(2);
    const m1 = r.machineOEEs.find(m => m.machineId === 'M1')!;
    const m2 = r.machineOEEs.find(m => m.machineId === 'M2')!;
    expect(m1.totalOk).toBe(50);
    expect(m1.totalNok).toBe(0);
    expect(m1.quality).toBe(100);
    expect(m2.totalOk).toBe(30);
    expect(m2.totalNok).toBe(5);
    expect(m2.quality).toBeCloseTo(85.71, 1);
  });
});

// ---------------------------------------------------------------------------
// 8) Helpers de cor
// ---------------------------------------------------------------------------
describe('oeeColor / oeeColorHsl', () => {
  it('verde (primary) para OEE >= 85', () => {
    expect(oeeColor(95)).toBe('text-primary');
    expect(oeeColor(85)).toBe('text-primary');
    expect(oeeColorHsl(85)).toBe('hsl(var(--status-active))');
  });

  it('âmbar (accent) entre 60 e 85', () => {
    expect(oeeColor(75)).toBe('text-accent');
    expect(oeeColor(60)).toBe('text-accent');
    expect(oeeColorHsl(70)).toBe('hsl(var(--status-setup))');
  });

  it('vermelho (destructive) abaixo de 60', () => {
    expect(oeeColor(59)).toBe('text-destructive');
    expect(oeeColor(0)).toBe('text-destructive');
    expect(oeeColorHsl(50)).toBe('hsl(var(--status-stopped))');
  });
});
