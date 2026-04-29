import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { calculatePlantOEE, oeeColor, oeeColorHsl, type MachineOEE, type PlantOEE } from '@/hooks/useOEE';
import { useProductionSimulator } from '@/hooks/useProductionSimulator';
import { Input } from '@/components/ui/input';
import { Search, FileText, Share2 } from 'lucide-react';

interface Machine {
  id: string;
  name: string;
  type: string;
  status: string;
  hourly_goal: number;
  current_oe_target: number;
}

interface MachineStats {
  produced: number;
  lastCycles: { time: number; value: number }[];
  lastStopTime: string | null;
  hasUnloggedStop: boolean;
  oee: MachineOEE | null;
}

function StatusDot({ status }: { status: string }) {
  const color = status === 'Active' ? 'bg-status-active status-glow-active' : status === 'Setup' ? 'bg-status-setup status-glow-setup' : status === 'Maintenance' ? 'bg-blue-500' : 'bg-status-stopped status-glow-stopped';
  return <div className={`w-5 h-5 rounded-full ${color}`} />;
}

function CircularProgress({ value, max, size = 100 }: { value: number; max: number; size?: number }) {
  const pct = Math.min((value / max) * 100, 100);
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const color = pct >= 80 ? 'hsl(var(--status-active))' : pct >= 50 ? 'hsl(var(--status-setup))' : 'hsl(var(--status-stopped))';

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
        strokeDasharray={circumference} strokeDashoffset={offset} className="transition-all duration-1000" />
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="middle" fill="hsl(var(--foreground))"
        className="text-lg font-mono font-bold" transform={`rotate(90, ${size / 2}, ${size / 2})`}>
        {value}/{max}
      </text>
    </svg>
  );
}

function OEEBadge({ label, value }: { label: string; value: number }) {
  const cls = oeeColor(value);
  return (
    <div className="text-center">
      <p className="text-[10px] font-mono text-muted-foreground">{label}</p>
      <p className={`text-sm font-bold font-mono ${cls}`}>{value.toFixed(0)}%</p>
    </div>
  );
}

function PlantOEEGauge({ plantOEE }: { plantOEE: PlantOEE | null }) {
  if (!plantOEE) return null;
  const oee = plantOEE.oee;
  const color = oeeColorHsl(oee);
  const radius = 70;
  const circumference = Math.PI * radius; // half circle
  const offset = circumference - (Math.min(oee, 100) / 100) * circumference;

  return (
    <Card className="glass rounded-2xl">
      <CardContent className="pt-6 pb-4 flex flex-col items-center">
        <p className="text-xs font-mono text-muted-foreground tracking-widest mb-2">OEE GLOBAL DA PLANTA</p>
        <div className="relative">
          <svg width="180" height="100" viewBox="0 0 180 100">
            <path d="M 10 90 A 70 70 0 0 1 170 90" fill="none" stroke="hsl(var(--border))" strokeWidth="10" strokeLinecap="round" />
            <path d="M 10 90 A 70 70 0 0 1 170 90" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={offset}
              className="transition-all duration-1000 animate-oee-glow" style={{ color }} />
          </svg>
          <div className="absolute inset-0 flex items-end justify-center pb-1">
            <span className={`text-4xl font-bold font-mono ${oeeColor(oee)}`}>{oee.toFixed(1)}%</span>
          </div>
        </div>
        <div className="flex gap-6 mt-3">
          <OEEBadge label="DISP" value={plantOEE.availability} />
          <OEEBadge label="PERF" value={plantOEE.performance} />
          <OEEBadge label="QUAL" value={plantOEE.quality} />
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [stats, setStats] = useState<Record<string, MachineStats>>({});
  const [plantOEE, setPlantOEE] = useState<PlantOEE | null>(null);
  const [search, setSearch] = useState('');
  const [shiftReportOpen, setShiftReportOpen] = useState(false);

  // Live production simulator - heartbeat every 3s
  useProductionSimulator(true);

  const fetchData = async () => {
    const { data: machineData } = await supabase.from('unidades_producao').select('*');
    if (!machineData) return;
    setMachines(machineData);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    const plantData = await calculatePlantOEE(todayISO);
    setPlantOEE(plantData);

    const statsMap: Record<string, MachineStats> = {};
    for (const m of machineData) {
      const { data: apontamentos } = await supabase
        .from('apontamentos')
        .select('qty_ok, start_time, calculated_cycle_time_seconds')
        .eq('machine_id', m.id)
        .gte('start_time', todayISO)
        .order('start_time', { ascending: false })
        .limit(10);

      const produced = apontamentos?.reduce((sum, a) => sum + a.qty_ok, 0) ?? 0;
      const lastCycles = (apontamentos ?? []).map((a, i) => ({
        time: i,
        value: Number(a.calculated_cycle_time_seconds ?? 0),
      })).reverse();

      const { data: lastStop } = await supabase
        .from('eventos_parada')
        .select('start_time')
        .eq('machine_id', m.id)
        .order('start_time', { ascending: false })
        .limit(1);

      const lastStopTime = lastStop?.[0]?.start_time ?? null;
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const hasUnloggedStop = m.status === 'Stopped' && (!lastStopTime || lastStopTime < fiveMinAgo);

      const mOEE = plantData.machineOEEs.find(o => o.machineId === m.id) ?? null;

      statsMap[m.id] = { produced, lastCycles, lastStopTime, hasUnloggedStop, oee: mOEE };
    }
    setStats(statsMap);
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel('dashboard-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unidades_producao' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apontamentos' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos_parada' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const filtered = machines.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) || m.type.toLowerCase().includes(search.toLowerCase())
  );

  const statusLabel = (s: string) => s === 'Active' ? 'Ativa' : s === 'Setup' ? 'Setup' : s === 'Maintenance' ? 'Manutenção' : 'Parada';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold font-mono tracking-tight text-foreground">MYND MONITOR — TELÃO</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar máquina..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 w-48 bg-secondary/50 border-border text-foreground h-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-xs font-mono text-muted-foreground">AO VIVO</span>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <PlantOEEGauge plantOEE={plantOEE} />
        <Card className="glass rounded-2xl flex-1">
          <CardContent className="pt-6 space-y-3">
            <p className="text-xs font-mono text-muted-foreground tracking-widest">FINANCEIRO RÁPIDO</p>
            {plantOEE && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-mono text-muted-foreground">RECEITA EST.</p>
                  <p className="text-xl font-bold font-mono text-primary">R${plantOEE.estimatedRevenue.toFixed(0)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted-foreground">CUSTO EST.</p>
                  <p className="text-xl font-bold font-mono text-destructive">R${plantOEE.estimatedCost.toFixed(0)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted-foreground">LUCRO LÍQUIDO</p>
                  <p className={`text-xl font-bold font-mono ${(plantOEE.estimatedRevenue - plantOEE.estimatedCost) >= 0 ? 'text-primary' : 'text-destructive'}`}>
                    R${(plantOEE.estimatedRevenue - plantOEE.estimatedCost).toFixed(0)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-destructive">CUSTO INATIVIDADE</p>
                  <p className="text-xl font-bold font-mono text-destructive">R${plantOEE.costOfInactivity.toFixed(0)}</p>
                </div>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="outline" className="border-border font-mono text-xs" onClick={() => setShiftReportOpen(true)}>
                <FileText className="h-3.5 w-3.5 mr-1" /> Relatório de Turno
              </Button>
              <Button size="sm" variant="outline" className="border-border font-mono text-xs" onClick={() => {
                if (!plantOEE) return;
                const profit = plantOEE.estimatedRevenue - plantOEE.estimatedCost;
                const today = new Date().toLocaleDateString('pt-BR');
                const msg = `📊 *Relatório de Turno — ${today}*\n🏭 OEE: ${plantOEE.oee.toFixed(1)}%\n📦 Peças: ${plantOEE.totalOk}\n💰 Lucro: R$${profit.toFixed(0)}\n🚫 Inatividade: R$${plantOEE.costOfInactivity.toFixed(0)}\n_MYND Monitor_`;
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
              }}>
                <Share2 className="h-3.5 w-3.5 mr-1" /> WhatsApp
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Shift Report Dialog */}
      <Dialog open={shiftReportOpen} onOpenChange={setShiftReportOpen}>
        <DialogContent className="glass-strong rounded-2xl max-w-lg">
          <DialogHeader><DialogTitle className="font-mono text-foreground">RELATÓRIO DE TURNO</DialogTitle></DialogHeader>
          {plantOEE && (
            <div className="space-y-4 font-mono text-sm">
              <p className="text-muted-foreground text-xs">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-secondary/30">
                  <p className="text-[10px] text-muted-foreground">OEE GLOBAL</p>
                  <p className={`text-2xl font-bold ${oeeColor(plantOEE.oee)}`}>{plantOEE.oee.toFixed(1)}%</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/30">
                  <p className="text-[10px] text-muted-foreground">PEÇAS BOAS</p>
                  <p className="text-2xl font-bold text-primary">{plantOEE.totalOk}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/30">
                  <p className="text-[10px] text-muted-foreground">DEFEITOS</p>
                  <p className="text-2xl font-bold text-destructive">{plantOEE.totalNok}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/30">
                  <p className="text-[10px] text-muted-foreground">PARADA TOTAL</p>
                  <p className="text-2xl font-bold text-accent">{plantOEE.totalDowntimeMin.toFixed(0)}m</p>
                </div>
              </div>
              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex justify-between"><span className="text-muted-foreground">Receita Bruta</span><span className="text-primary font-bold">R${plantOEE.estimatedRevenue.toFixed(0)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Custo Total</span><span className="text-destructive font-bold">R${plantOEE.estimatedCost.toFixed(0)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Custo Inatividade</span><span className="text-destructive font-bold">R${plantOEE.costOfInactivity.toFixed(0)}</span></div>
                <div className="flex justify-between border-t border-border pt-2"><span className="text-foreground font-bold">Lucro Líquido</span><span className={`font-bold ${(plantOEE.estimatedRevenue - plantOEE.estimatedCost) >= 0 ? 'text-primary' : 'text-destructive'}`}>R${(plantOEE.estimatedRevenue - plantOEE.estimatedCost).toFixed(0)}</span></div>
              </div>
              <p className="text-[10px] text-muted-foreground">Principal motivo de parada: {plantOEE.topDowntimeReason}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {machines.length === 0 ? (
        <Card className="glass rounded-2xl">
          <CardContent className="p-12 text-center text-muted-foreground">
            <p className="font-mono text-lg">NENHUMA MÁQUINA CADASTRADA</p>
            <p className="text-sm mt-2">Adicione máquinas no painel de Gestão para começar.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {filtered.map(m => {
            const s = stats[m.id] ?? { produced: 0, lastCycles: [], hasUnloggedStop: false, oee: null };
            const mOee = s.oee;
            return (
              <Card key={m.id} className={`glass rounded-2xl relative overflow-hidden ${s.hasUnloggedStop ? 'animate-pulse-alert border-destructive' : ''}`}>
                {s.hasUnloggedStop && (
                  <div className="absolute top-0 left-0 right-0 bg-destructive/20 text-destructive text-xs font-mono text-center py-1">
                    ⚠ PARADA NÃO REGISTRADA
                  </div>
                )}
                <CardHeader className={`pb-2 ${s.hasUnloggedStop ? 'pt-8' : ''}`}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-mono text-card-foreground">{m.name}</CardTitle>
                    <StatusDot status={m.status} />
                  </div>
                  <p className="text-xs text-muted-foreground uppercase font-mono">{m.type} — {statusLabel(m.status)}</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-center">
                    <CircularProgress value={s.produced} max={m.hourly_goal * 8} />
                  </div>

                  {mOee && (
                    <div className="grid grid-cols-4 gap-1 bg-secondary/30 rounded-lg p-2">
                      <OEEBadge label="OEE" value={mOee.oee} />
                      <OEEBadge label="DISP" value={mOee.availability} />
                      <OEEBadge label="PERF" value={mOee.performance} />
                      <OEEBadge label="QUAL" value={mOee.quality} />
                    </div>
                  )}

                  <div className="h-16">
                    {s.lastCycles.length > 1 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={s.lastCycles}>
                          <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-muted-foreground font-mono">
                        SEM DADOS DE CICLO
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between text-xs font-mono text-muted-foreground">
                    <span>Meta OEE: {m.current_oe_target}%</span>
                    <span>Meta: {m.hourly_goal}/hr</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
