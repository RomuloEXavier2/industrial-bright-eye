import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Play, Square, Plus, Minus, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface Machine { id: string; name: string; type: string; status: string; }
interface Part { id: string; sku: string; name: string; }
interface ActiveRecord { id: string; machine_id: string; part_id: string; qty_ok: number; qty_nok: number; start_time: string; }

export default function OperatorTerminal() {
  const { user } = useAuth();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [selectedMachine, setSelectedMachine] = useState('');
  const [selectedPart, setSelectedPart] = useState('');
  const [activeRecord, setActiveRecord] = useState<ActiveRecord | null>(null);
  const [stopReason, setStopReason] = useState('');
  const [stopDialogOpen, setStopDialogOpen] = useState(false);

  useEffect(() => {
    supabase.from('unidades_producao').select('id, name, type, status').then(({ data }) => data && setMachines(data));
    supabase.from('catalogo_pecas').select('id, sku, name').then(({ data }) => data && setParts(data));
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
    toast.success('Production started!');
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

  const stopProduction = async () => {
    if (!activeRecord) return;
    const endTime = new Date().toISOString();
    const startTime = new Date(activeRecord.start_time).getTime();
    const totalSeconds = (Date.now() - startTime) / 1000;
    const totalParts = activeRecord.qty_ok + activeRecord.qty_nok;
    const cycleTime = totalParts > 0 ? totalSeconds / totalParts : 0;
    const efficiency = totalParts > 0 ? (activeRecord.qty_ok / totalParts) * 100 : 0;

    await supabase.from('apontamentos').update({
      end_time: endTime,
      calculated_cycle_time_seconds: cycleTime,
      efficiency_percentage: efficiency,
    }).eq('id', activeRecord.id);

    await supabase.from('unidades_producao').update({ status: 'Stopped' }).eq('id', activeRecord.machine_id);
    setActiveRecord(null);
    toast.success('Production stopped');
  };

  const reportDowntime = async () => {
    if (!selectedMachine || !stopReason) return;
    await supabase.from('eventos_parada').insert({
      machine_id: selectedMachine,
      reason: stopReason as any,
    });
    await supabase.from('unidades_producao').update({ status: 'Stopped' }).eq('id', selectedMachine);
    if (activeRecord) await stopProduction();
    setStopDialogOpen(false);
    setStopReason('');
    toast.success('Downtime reported');
  };

  const machineName = machines.find(m => m.id === selectedMachine)?.name;
  const partName = parts.find(p => p.id === selectedPart)?.name;

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">TERMINAL DO OPERADOR</h1>

      {!activeRecord ? (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-card-foreground font-mono">New Production Run</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-mono text-muted-foreground">MACHINE</label>
              <Select value={selectedMachine} onValueChange={setSelectedMachine}>
                <SelectTrigger className="bg-secondary border-border text-foreground h-14 text-lg"><SelectValue placeholder="Select machine..." /></SelectTrigger>
                <SelectContent>{machines.map(m => <SelectItem key={m.id} value={m.id}>{m.name} ({m.type})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-mono text-muted-foreground">PART SKU</label>
              <Select value={selectedPart} onValueChange={setSelectedPart}>
                <SelectTrigger className="bg-secondary border-border text-foreground h-14 text-lg"><SelectValue placeholder="Select part..." /></SelectTrigger>
                <SelectContent>{parts.map(p => <SelectItem key={p.id} value={p.id}>{p.sku} — {p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button onClick={startProduction} disabled={!selectedMachine || !selectedPart}
              className="w-full h-16 text-xl bg-primary text-primary-foreground hover:bg-primary/90">
              <Play className="mr-2 h-6 w-6" /> START PRODUCTION
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="bg-card border-primary/30 border-2">
            <CardContent className="pt-6">
              <div className="text-center space-y-1">
                <p className="text-xs font-mono text-muted-foreground">PRODUCING ON</p>
                <p className="text-lg font-bold text-primary font-mono">{machineName}</p>
                <p className="text-sm text-muted-foreground font-mono">{partName}</p>
              </div>
            </CardContent>
          </Card>

          {/* Good parts */}
          <Card className="bg-card border-border">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-muted-foreground">GOOD PARTS</p>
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
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-muted-foreground">DEFECTS</p>
                  <p className="text-5xl font-bold font-mono text-destructive">{activeRecord.qty_nok}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="lg" onClick={() => updateCount('qty_nok', -1)} variant="outline" className="h-16 w-16 text-2xl border-border"><Minus /></Button>
                  <Button size="lg" onClick={() => updateCount('qty_nok', 1)} variant="destructive" className="h-16 w-16 text-2xl"><Plus /></Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Button onClick={stopProduction} variant="outline" className="w-full h-14 text-lg border-border">
            <Square className="mr-2 h-5 w-5" /> FINISH PRODUCTION
          </Button>

          <Dialog open={stopDialogOpen} onOpenChange={setStopDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" className="w-full h-14 text-lg">
                <AlertTriangle className="mr-2 h-5 w-5" /> STOP — REPORT DOWNTIME
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle className="text-card-foreground font-mono">Report Downtime Reason</DialogTitle>
              </DialogHeader>
              <Select value={stopReason} onValueChange={setStopReason}>
                <SelectTrigger className="bg-secondary border-border text-foreground"><SelectValue placeholder="Select reason..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Breakdown">Breakdown</SelectItem>
                  <SelectItem value="Material Lack">Material Lack</SelectItem>
                  <SelectItem value="Setup">Setup</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={reportDowntime} disabled={!stopReason} variant="destructive" className="w-full">
                Confirm Downtime
              </Button>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
