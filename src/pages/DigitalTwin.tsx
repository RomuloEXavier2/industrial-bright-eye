import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import FactoryFloor3D from '@/components/FactoryFloor3D';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { calculatePlantOEE, oeeColor, type MachineOEE } from '@/hooks/useOEE';
import { X, Activity, TrendingUp, CheckCircle, Timer, Cpu } from 'lucide-react';

interface Machine {
  id: string;
  name: string;
  type: string;
  status: string;
  hourly_goal: number;
  current_oe_target: number;
  hourly_machine_cost: number | null;
}

export default function DigitalTwin() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [machineOEEs, setMachineOEEs] = useState<MachineOEE[]>([]);

  const fetchData = async () => {
    const { data } = await supabase.from('unidades_producao').select('*');
    if (data) setMachines(data);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const plant = await calculatePlantOEE(today.toISOString());
    setMachineOEEs(plant.machineOEEs);
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const ch = supabase
      .channel('twin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unidades_producao' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apontamentos' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const selected = machines.find(m => m.id === selectedId);
  const selectedOee = machineOEEs.find(o => o.machineId === selectedId);

  const statusLabel = (s: string) =>
    s === 'Active' ? 'Ativa' : s === 'Setup' ? 'Setup' : s === 'Maintenance' ? 'Manutenção' : 'Parada';
  const statusColor = (s: string) =>
    s === 'Active' ? 'bg-primary/20 text-primary border-primary/30' :
    s === 'Setup' ? 'bg-accent/20 text-accent border-accent/30' :
    s === 'Maintenance' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
    'bg-destructive/20 text-destructive border-destructive/30';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Cpu className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold font-mono text-foreground">DIGITAL TWIN</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-mono text-muted-foreground">TEMPO REAL</span>
        </div>
      </div>

      {machines.length === 0 ? (
        <Card className="glass rounded-2xl">
          <CardContent className="p-12 text-center text-muted-foreground">
            <p className="font-mono text-lg">NENHUMA MÁQUINA CADASTRADA</p>
            <p className="text-sm mt-2">Adicione máquinas na aba Gestão.</p>
          </CardContent>
        </Card>
      ) : (
        <FactoryFloor3D
          machines={machines}
          onSelectMachine={(id) => setSelectedId(id === selectedId ? null : id)}
          selectedMachineId={selectedId}
        />
      )}

      {selected && selectedOee && (
        <Card className="glass rounded-2xl animate-fade-in relative">
          <button onClick={() => setSelectedId(null)} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-3">
              <CardTitle className="text-lg font-mono text-foreground">{selected.name}</CardTitle>
              <Badge variant="outline" className={statusColor(selected.status)}>{statusLabel(selected.status)}</Badge>
            </div>
            <p className="text-xs font-mono text-muted-foreground uppercase">{selected.type} — Meta: {selected.hourly_goal}/hr — OEE Alvo: {selected.current_oe_target}%</p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center p-3 rounded-xl bg-secondary/30">
                <Activity className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-[10px] font-mono text-muted-foreground">OEE</p>
                <p className={`text-2xl font-bold font-mono ${oeeColor(selectedOee.oee)}`}>{selectedOee.oee.toFixed(1)}%</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-secondary/30">
                <TrendingUp className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-[10px] font-mono text-muted-foreground">DISP</p>
                <p className={`text-2xl font-bold font-mono ${oeeColor(selectedOee.availability)}`}>{selectedOee.availability.toFixed(1)}%</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-secondary/30">
                <Timer className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-[10px] font-mono text-muted-foreground">PERF</p>
                <p className={`text-2xl font-bold font-mono ${oeeColor(selectedOee.performance)}`}>{selectedOee.performance.toFixed(1)}%</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-secondary/30">
                <CheckCircle className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-[10px] font-mono text-muted-foreground">QUAL</p>
                <p className={`text-2xl font-bold font-mono ${oeeColor(selectedOee.quality)}`}>{selectedOee.quality.toFixed(1)}%</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-3">
              <div className="text-center p-2 rounded-lg bg-secondary/20">
                <p className="text-[10px] font-mono text-muted-foreground">BOAS</p>
                <p className="text-lg font-bold font-mono text-primary">{selectedOee.totalOk}</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-secondary/20">
                <p className="text-[10px] font-mono text-muted-foreground">DEFEITOS</p>
                <p className="text-lg font-bold font-mono text-destructive">{selectedOee.totalNok}</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-secondary/20">
                <p className="text-[10px] font-mono text-muted-foreground">PARADA</p>
                <p className="text-lg font-bold font-mono text-accent">{selectedOee.downtimeMin.toFixed(0)}m</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
