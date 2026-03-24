import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { calculatePlantOEE, oeeColor, oeeColorHsl, type MachineOEE } from '@/hooks/useOEE';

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
  const color = status === 'Active' ? 'bg-status-active status-glow-active' : status === 'Setup' ? 'bg-status-setup status-glow-setup' : 'bg-status-stopped status-glow-stopped';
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

export default function Dashboard() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [stats, setStats] = useState<Record<string, MachineStats>>({});

  const fetchData = async () => {
    const { data: machineData } = await supabase.from('unidades_producao').select('*');
    if (!machineData) return;
    setMachines(machineData);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    const plantOEE = await calculatePlantOEE(todayISO);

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

      const mOEE = plantOEE.machineOEEs.find(o => o.machineId === m.id) ?? null;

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
      .channel('dashboard-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unidades_producao' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apontamentos' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-mono tracking-tight text-foreground">DASHBOARD — TELÃO</h1>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-mono text-muted-foreground">LIVE</span>
        </div>
      </div>

      {machines.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="p-12 text-center text-muted-foreground">
            <p className="font-mono text-lg">NENHUMA MÁQUINA CADASTRADA</p>
            <p className="text-sm mt-2">Adicione máquinas no painel de Gestão para começar.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {machines.map(m => {
            const s = stats[m.id] ?? { produced: 0, lastCycles: [], hasUnloggedStop: false, oee: null };
            const mOee = s.oee;
            return (
              <Card key={m.id} className={`bg-card border-border relative overflow-hidden ${s.hasUnloggedStop ? 'animate-pulse-alert border-destructive' : ''}`}>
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
                  <p className="text-xs text-muted-foreground uppercase font-mono">{m.type} — {m.status}</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-center">
                    <CircularProgress value={s.produced} max={m.hourly_goal * 8} />
                  </div>

                  {/* OEE Metrics */}
                  {mOee && (
                    <div className="grid grid-cols-4 gap-1 bg-secondary/50 rounded-lg p-2">
                      <OEEBadge label="OEE" value={mOee.oee} />
                      <OEEBadge label="AVAIL" value={mOee.availability} />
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
