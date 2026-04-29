import { supabase } from '@/integrations/supabase/client';

export interface MachineOEE {
  machineId: string;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  totalOk: number;
  totalNok: number;
  downtimeMin: number;
  costOfInactivity: number;
}

export interface PlantOEE {
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  totalOk: number;
  totalNok: number;
  totalDowntimeMin: number;
  estimatedRevenue: number;
  estimatedCost: number;
  costOfInactivity: number;
  topDowntimeReason: string;
  machineOEEs: MachineOEE[];
}

export function oeeColor(oee: number): string {
  if (oee >= 85) return 'text-primary';
  if (oee >= 60) return 'text-accent';
  return 'text-destructive';
}

export function oeeColorHsl(oee: number): string {
  if (oee >= 85) return 'hsl(var(--status-active))';
  if (oee >= 60) return 'hsl(var(--status-setup))';
  return 'hsl(var(--status-stopped))';
}

// ---------------------------------------------------------------------------
// Tipos de input para o cálculo puro (espelham a forma do retorno do Supabase)
// ---------------------------------------------------------------------------
export interface ApontamentoInput {
  machine_id: string;
  part_id: string;
  qty_ok: number;
  qty_nok: number;
  start_time: string;
  end_time?: string | null;
  calculated_cycle_time_seconds?: number | null;
}

export interface ParadaInput {
  machine_id: string;
  reason: string;
  start_time: string;
  end_time?: string | null;
  duration_minutes?: number | null;
}

export interface MachineInput {
  id: string;
  hourly_machine_cost?: number | null;
  hourly_goal?: number | null;
}

export interface PartInput {
  id: string;
  material_cost?: number | null;
  standard_cycle_time_seconds?: number | null;
}

export interface OEEInputs {
  apontamentos: ApontamentoInput[];
  paradas: ParadaInput[];
  machines: MachineInput[];
  parts: PartInput[];
  now?: Date;
}

// ---------------------------------------------------------------------------
// Cálculo puro — testável sem Supabase
// ---------------------------------------------------------------------------
export function computePlantOEE(inputs: OEEInputs): PlantOEE {
  const apontamentos = inputs.apontamentos ?? [];
  const paradas = inputs.paradas ?? [];
  const machines = inputs.machines ?? [];
  const parts = inputs.parts ?? [];
  const now = inputs.now ?? new Date();

  const totalOk = apontamentos.reduce((s, a) => s + (a.qty_ok ?? 0), 0);
  const totalNok = apontamentos.reduce((s, a) => s + (a.qty_nok ?? 0), 0);
  const totalParts = totalOk + totalNok;

  // Downtime per machine
  const downtimeByMachine: Record<string, number> = {};
  const reasonCounts: Record<string, number> = {};
  let totalDowntimeMin = 0;

  paradas.forEach(p => {
    let mins = 0;
    if (p.duration_minutes) mins = Number(p.duration_minutes);
    else if (p.end_time) mins = (new Date(p.end_time).getTime() - new Date(p.start_time).getTime()) / 60000;
    else mins = (now.getTime() - new Date(p.start_time).getTime()) / 60000;
    totalDowntimeMin += mins;
    downtimeByMachine[p.machine_id] = (downtimeByMachine[p.machine_id] ?? 0) + mins;
    reasonCounts[p.reason] = (reasonCounts[p.reason] ?? 0) + mins;
  });

  const topDowntimeReason = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None';

  const daysSoFar = now.getDate();
  const workDays = Math.max(1, Math.round((daysSoFar * 5) / 7));
  const machineCount = Math.max(1, machines.length);
  const plannedMinutes = workDays * 8 * 60 * machineCount;

  const availability = plannedMinutes > 0
    ? Math.min(100, ((plannedMinutes - totalDowntimeMin) / plannedMinutes) * 100)
    : 100;

  const operatingMinutes = Math.max(0, plannedMinutes - totalDowntimeMin);
  let idealTotalSeconds = 0;
  apontamentos.forEach(a => {
    const part = parts.find(p => p.id === a.part_id);
    idealTotalSeconds += (part?.standard_cycle_time_seconds ?? 60) * (a.qty_ok + a.qty_nok);
  });
  const performance = operatingMinutes > 0
    ? Math.min(100, (idealTotalSeconds / 60 / operatingMinutes) * 100)
    : 0;
  const quality = totalParts > 0 ? (totalOk / totalParts) * 100 : 100;
  const oee = (availability * performance * quality) / 10000;

  // Financial
  let totalMaterialCost = 0;
  let totalMachineCost = 0;
  apontamentos.forEach(a => {
    const part = parts.find(p => p.id === a.part_id);
    const machine = machines.find(m => m.id === a.machine_id);
    totalMaterialCost += Number(part?.material_cost ?? 0) * (a.qty_ok + a.qty_nok);
    if (a.end_time && a.start_time) {
      const hours = (new Date(a.end_time).getTime() - new Date(a.start_time).getTime()) / 3600000;
      totalMachineCost += hours * Number(machine?.hourly_machine_cost ?? 0);
    }
  });

  let totalCostOfInactivity = 0;
  const machineOEEs: MachineOEE[] = machines.map(m => {
    const mApontamentos = apontamentos.filter(a => a.machine_id === m.id);
    const mOk = mApontamentos.reduce((s, a) => s + a.qty_ok, 0);
    const mNok = mApontamentos.reduce((s, a) => s + a.qty_nok, 0);
    const mTotal = mOk + mNok;
    const mDowntime = downtimeByMachine[m.id] ?? 0;
    const mPlanned = workDays * 8 * 60;
    const mAvail = mPlanned > 0 ? Math.min(100, ((mPlanned - mDowntime) / mPlanned) * 100) : 100;
    const mOperating = Math.max(0, mPlanned - mDowntime);
    let mIdealSec = 0;
    mApontamentos.forEach(a => {
      const part = parts.find(p => p.id === a.part_id);
      mIdealSec += (part?.standard_cycle_time_seconds ?? 60) * (a.qty_ok + a.qty_nok);
    });
    const mPerf = mOperating > 0 ? Math.min(100, (mIdealSec / 60 / mOperating) * 100) : 0;
    const mQual = mTotal > 0 ? (mOk / mTotal) * 100 : 100;
    const mOee = (mAvail * mPerf * mQual) / 10000;
    const costOfInactivity = (mDowntime / 60) * Number(m.hourly_machine_cost ?? 150);
    totalCostOfInactivity += costOfInactivity;

    return {
      machineId: m.id,
      availability: mAvail,
      performance: mPerf,
      quality: mQual,
      oee: mOee,
      totalOk: mOk,
      totalNok: mNok,
      downtimeMin: mDowntime,
      costOfInactivity,
    };
  });

  return {
    availability,
    performance,
    quality,
    oee,
    totalOk,
    totalNok,
    totalDowntimeMin,
    estimatedRevenue: totalMaterialCost * 2.5,
    estimatedCost: totalMaterialCost + totalMachineCost,
    costOfInactivity: totalCostOfInactivity,
    topDowntimeReason,
    machineOEEs,
  };
}

// ---------------------------------------------------------------------------
// Wrapper que busca os dados do Supabase e delega para o cálculo puro
// ---------------------------------------------------------------------------
export async function calculatePlantOEE(periodStart?: string): Promise<PlantOEE> {
  const now = new Date();
  const start = periodStart ?? new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [
    { data: apontamentos },
    { data: paradas },
    { data: machines },
    { data: parts },
  ] = await Promise.all([
    supabase
      .from('apontamentos')
      .select('qty_ok, qty_nok, start_time, end_time, calculated_cycle_time_seconds, machine_id, part_id')
      .gte('start_time', start),
    supabase
      .from('eventos_parada')
      .select('duration_minutes, start_time, end_time, machine_id, reason')
      .gte('start_time', start),
    supabase
      .from('unidades_producao')
      .select('id, hourly_machine_cost, hourly_goal'),
    supabase
      .from('catalogo_pecas')
      .select('id, material_cost, standard_cycle_time_seconds'),
  ]);

  return computePlantOEE({
    apontamentos: (apontamentos ?? []) as ApontamentoInput[],
    paradas: (paradas ?? []) as ParadaInput[],
    machines: (machines ?? []) as MachineInput[],
    parts: (parts ?? []) as PartInput[],
    now,
  });
}
