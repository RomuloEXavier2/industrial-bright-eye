import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Play, Square, Plus, Minus, AlertTriangle, Timer, Gauge } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface Machine { id: string; name: string; type: string; status: string; }
interface Part { id: string; sku: string; name: string; standard_cycle_time_seconds: number; }
interface ActiveRecord { id: string; machine_id: string; part_id: string; qty_ok: number; qty_nok: number; start_time: string; }

const DEFECT_CATEGORIES = ['Dimensional', 'Surface', 'Material', 'Assembly', 'Other'] as const;

export default function OperatorTerminal() {
  const { user } = useAuth();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [selectedMachine, setSelectedMachine] = useState('');
  const [selectedPart, setSelectedPart] = useState('');
  const [activeRecord, setActiveRecord] = useState<ActiveRecord | null>(null);
  const [stopReason, setStopReason] = useState('');
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const [defectDialogOpen, setDefectDialogOpen] = useState(false);
  const [defectCategory, setDefectCategory] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('unidades_producao').select('id, name, type, status'),
      supabase.from('catalogo_pecas').select('id, sku, name, standard_cycle_time_seconds'),
    ]).then(([mRes, pRes]) => {
      if (mRes.data) setMachines(mRes.data);
      if (pRes.data) setParts(pRes.data);
    });
  }, []);

  // Check for active production record
  useEffect(() => {
    if (!user) return;
    supabase.from('apontamentos')
      .select('*')
      .eq('user_id', user.id)
      .is('end_time', null)
      .order('start_time', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data?.[0]) {
          setActiveRecord(data[0]);
          setSelectedMachine(data[0].machine_id);
          setSelectedPart(data[0].part_id);
        }
      });
  }, [user]);

  // Timer
  useEffect(() => {
    if (activeRecord) {
      const tick = () => setElapsed(Math.floor((Date.now() - new Date(activeRecord.start_time).getTime()) / 1000));
      tick();
      timerRef.current = setInterval(tick, 1000);
      return () => { if (timerRef.current) clearInterval(timerRef.current); };
    } else {
      setElapsed(0);
    }
  }, [activeRecord]);

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const selectedPartData = parts.find(p => p.id === selectedPart);
  const totalParts = activeRecord ? activeRecord.qty_ok + activeRecord.qty_nok : 0;
  const actualCycleTime = totalParts > 0 && elapsed > 0 ? elapsed / totalParts : 0;
  const standardCycle = selectedPartData?.standard_cycle_time_seconds ?? 60;
  const liveEfficiency = actualCycleTime > 0 ? Math.min(100, (standardCycle / actualCycleTime) * 100) : 0;

  const startProduction = async () => {
    if (!selectedMachine || !selectedPart || !user) return;
    const { data, error } = await supabase.from('apontamentos').insert({
      machine_id: selectedMachine,
      part_id: selectedPart,
      user_id: user.id,
      qty_ok: 0,
      qty_nok: 0,
    }).select().single();
    if (error) { toast.error(error.message); return; }
    setActiveRecord(data);
    await supabase.from('unidades_producao').update({ status: 'Active' }).eq('id', selectedMachine);
    toast.success('Produção iniciada!');
  };

  const updateCount = async (field: 'qty_ok' | 'qty_nok', delta: number) => {
    if (!activeRecord) return;
    const newVal = Math.max(0, (field === 'qty_ok' ? activeRecord.qty_ok : activeRecord.qty_nok) + delta);
    const { error } = await supabase.from('apontamentos')
      .update({ [field]: newVal })
      .eq('id', activeRecord.id);
    if (error) { toast.error(error.message); return; }
    setActiveRecord({ ...activeRecord, [field]: newVal });
  };

  const addDefect = async () => {
    if (!activeRecord || !defectCategory) return;
    await updateCount('qty_nok', 1);
    setDefectCategory('');
    setDefectDialogOpen(false);
    toast.success(`Defeito registrado: ${defectCategory}`);
  };

  const stopProduction = async () => {
    if (!activeRecord) return;
    const endTime = new Date().toISOString();
    const startTime = new Date(activeRecord.start_time).getTime();
    const totalSeconds = (Date.now() - startTime) / 1000;
    const total = activeRecord.qty_ok + activeRecord.qty_nok;
    const cycleTime = total > 0 ? totalSeconds / total : 0;
    const efficiency = total > 0 ? (activeRecord.qty_ok / total) * 100 : 0;

    await supabase.from('apontamentos').update({
      end_time: endTime,
      calculated_cycle_time_seconds: cycleTime,
      efficiency_percentage: efficiency,
    }).eq('id', activeRecord.id);

    await supabase.from('unidades_producao').update({ status: 'Stopped' }).eq('id', activeRecord.machine_id);
    setActiveRecord(null);
    toast.success('Produção finalizada');
  };

  const reportDowntime = async () => {
    if (!selectedMachine || !stopReason) return;
    await supabase.from('eventos_parada').insert({
      machine_id: selectedMachine,
      reason: stopReason,
    });
    await supabase.from('unidades_producao').update({ status: 'Stopped' }).eq('id', selectedMachine);
    if (activeRecord) await stopProduction();
    setStopDialogOpen(false);
    setStopReason('');
    toast.success('Parada registrada');
  };

  const machineName = machines.find(m => m.id === selectedMachine)?.name;
  const partName = parts.find(p => p.id === selectedPart)?.name;
  const effColor = liveEfficiency >= 85 ? 'text-primary' : liveEfficiency >= 60 ? 'text-accent' : 'text-destructive';
  const effBarColor = liveEfficiency >= 85 ? 'bg-primary' : liveEfficiency >= 60 ? 'bg-accent' : 'bg-destructive';

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <h1 className="text-2xl font-bold font-mono text-foreground">TERMINAL DO OPERADOR</h1>

      {!activeRecord ? (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-card-foreground font-mono">Nova Ordem de Produção</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-mono text-muted-foreground">MÁQUINA</label>
              <Select value={selectedMachine} onValueChange={setSelectedMachine}>
                <SelectTrigger className="bg-secondary border-border text-foreground h-14 text-lg"><SelectValue placeholder="Selecione a máquina..." /></SelectTrigger>
                <SelectContent>{machines.map(m => <SelectItem key={m.id} value={m.id}>{m.name} ({m.type})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-mono text-muted-foreground">PEÇA / SKU</label>
              <Select value={selectedPart} onValueChange={setSelectedPart}>
                <SelectTrigger className="bg-secondary border-border text-foreground h-14 text-lg"><SelectValue placeholder="Selecione a peça..." /></SelectTrigger>
                <SelectContent>{parts.map(p => <SelectItem key={p.id} value={p.id}>{p.sku} — {p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {machines.length === 0 && (
              <p className="text-xs text-muted-foreground font-mono text-center py-2">
                Nenhuma máquina cadastrada. Vá em Gestão para adicionar.
              </p>
            )}
            <Button onClick={startProduction} disabled={!selectedMachine || !selectedPart}
              className="w-full h-16 text-xl bg-primary text-primary-foreground hover:bg-primary/90">
              <Play className="mr-2 h-6 w-6" /> INICIAR PRODUÇÃO
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {/* Machine & Part Info */}
          <Card className="bg-card border-primary/30 border-2">
            <CardContent className="pt-4 pb-4">
              <div className="text-center space-y-1">
                <p className="text-xs font-mono text-muted-foreground">PRODUZINDO EM</p>
                <p className="text-lg font-bold text-primary font-mono">{machineName}</p>
                <p className="text-sm text-muted-foreground font-mono">{partName}</p>
              </div>
            </CardContent>
          </Card>

          {/* Session Timer & Live Efficiency */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="bg-card border-border">
              <CardContent className="pt-4 pb-4 text-center">
                <Timer className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs font-mono text-muted-foreground">TEMPO</p>
                <p className="text-2xl font-bold font-mono text-foreground tabular-nums">{formatTime(elapsed)}</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="pt-4 pb-4 text-center">
                <Gauge className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs font-mono text-muted-foreground">EFICIÊNCIA</p>
                <p className={`text-2xl font-bold font-mono tabular-nums ${effColor}`}>{liveEfficiency.toFixed(0)}%</p>
              </CardContent>
            </Card>
          </div>
          {/* Efficiency bar */}
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary">
            <div className={`h-full transition-all duration-500 ${effBarColor}`} style={{ width: `${Math.min(100, liveEfficiency)}%` }} />
          </div>
          <p className="text-xs font-mono text-muted-foreground text-center">
            Ciclo atual: {actualCycleTime > 0 ? actualCycleTime.toFixed(1) : '—'}s / Padrão: {standardCycle}s
          </p>

          {/* Good parts */}
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-muted-foreground">PEÇAS BOAS</p>
                  <p className="text-5xl font-bold font-mono text-primary">{activeRecord.qty_ok}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="lg" onClick={() => updateCount('qty_ok', -1)} variant="outline" className="h-16 w-16 text-2xl border-border"><Minus /></Button>
                  <Button size="lg" onClick={() => updateCount('qty_ok', 1)} className="h-16 w-16 text-2xl bg-primary text-primary-foreground"><Plus /></Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Defects */}
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-muted-foreground">DEFEITOS</p>
                  <p className="text-5xl font-bold font-mono text-destructive">{activeRecord.qty_nok}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="lg" onClick={() => updateCount('qty_nok', -1)} variant="outline" className="h-16 w-16 text-2xl border-border"><Minus /></Button>
                  <Dialog open={defectDialogOpen} onOpenChange={setDefectDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="lg" variant="destructive" className="h-16 w-16 text-2xl"><Plus /></Button>
                    </DialogTrigger>
                    <DialogContent className="bg-card border-border">
                      <DialogHeader>
                        <DialogTitle className="text-card-foreground font-mono">Categoria do Defeito</DialogTitle>
                      </DialogHeader>
                      <div className="grid grid-cols-1 gap-2">
                        {DEFECT_CATEGORIES.map(cat => (
                          <Button key={cat} variant={defectCategory === cat ? 'destructive' : 'outline'}
                            className="h-14 text-lg font-mono border-border"
                            onClick={() => setDefectCategory(cat)}>
                            {cat}
                          </Button>
                        ))}
                      </div>
                      <Button onClick={addDefect} disabled={!defectCategory} variant="destructive" className="w-full h-12 mt-2">
                        Confirmar Defeito
                      </Button>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardContent>
          </Card>

          <Button onClick={stopProduction} variant="outline" className="w-full h-14 text-lg border-border">
            <Square className="mr-2 h-5 w-5" /> FINALIZAR PRODUÇÃO
          </Button>

          <Dialog open={stopDialogOpen} onOpenChange={setStopDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" className="w-full h-14 text-lg">
                <AlertTriangle className="mr-2 h-5 w-5" /> PARAR — REGISTRAR PARADA
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle className="text-card-foreground font-mono">Motivo da Parada</DialogTitle>
              </DialogHeader>
              <Select value={stopReason} onValueChange={setStopReason}>
                <SelectTrigger className="bg-secondary border-border text-foreground"><SelectValue placeholder="Selecione o motivo..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Breakdown">Quebra</SelectItem>
                  <SelectItem value="Material Lack">Falta de Material</SelectItem>
                  <SelectItem value="Setup">Setup</SelectItem>
                  <SelectItem value="Other">Outro</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={reportDowntime} disabled={!stopReason} variant="destructive" className="w-full">
                Confirmar Parada
              </Button>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
