import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Printer, AlertTriangle, Search, Wrench } from 'lucide-react';
import { calculatePlantOEE } from '@/hooks/useOEE';

function PartsTab() {
  const [parts, setParts] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [editPart, setEditPart] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ sku: '', name: '', standard_cycle_time_seconds: 60, material_cost: 0, supplier_id: '' });

  const load = async () => {
    const [{ data }, { data: s }] = await Promise.all([
      supabase.from('catalogo_pecas').select('*, fornecedores(name)').order('name'),
      supabase.from('fornecedores').select('id, name'),
    ]);
    if (data) setParts(data);
    if (s) setSuppliers(s);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditPart(null); setForm({ sku: '', name: '', standard_cycle_time_seconds: 60, material_cost: 0, supplier_id: '' }); setDialogOpen(true); };
  const openEdit = (p: any) => { setEditPart(p); setForm({ sku: p.sku, name: p.name, standard_cycle_time_seconds: p.standard_cycle_time_seconds, material_cost: p.material_cost, supplier_id: p.supplier_id ?? '' }); setDialogOpen(true); };

  const save = async () => {
    const payload = { ...form, supplier_id: form.supplier_id || null };
    if (editPart) {
      const { error } = await supabase.from('catalogo_pecas').update(payload).eq('id', editPart.id);
      if (error) { toast.error('Erro ao salvar: ' + error.message); return; }
    } else {
      const { error } = await supabase.from('catalogo_pecas').insert(payload);
      if (error) { toast.error('Erro ao salvar: ' + error.message); return; }
    }
    toast.success('Peça salva com sucesso!');
    setDialogOpen(false);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from('catalogo_pecas').delete().eq('id', id);
    toast.success('Peça removida com sucesso!');
    load();
  };

  const filtered = parts.filter(p =>
    p.sku.toLowerCase().includes(search.toLowerCase()) ||
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2 className="font-mono text-lg text-foreground">Catálogo de Peças</h2>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar peça..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-44 bg-secondary/50 border-border text-foreground h-9" />
          </div>
          <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
        </div>
      </div>
      <div className="rounded-xl glass overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">SKU</TableHead>
            <TableHead className="text-muted-foreground font-mono">Nome</TableHead>
            <TableHead className="text-muted-foreground font-mono">Ciclo (s)</TableHead>
            <TableHead className="text-muted-foreground font-mono">Custo Mat.</TableHead>
            <TableHead className="text-muted-foreground font-mono">Fornecedor</TableHead>
            <TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {filtered.map(p => (
              <TableRow key={p.id} className="border-border">
                <TableCell className="font-mono text-foreground">{p.sku}</TableCell>
                <TableCell className="text-foreground">{p.name}</TableCell>
                <TableCell className="font-mono text-foreground">{p.standard_cycle_time_seconds}</TableCell>
                <TableCell className="font-mono text-foreground">R${Number(p.material_cost).toFixed(2)}</TableCell>
                <TableCell className="text-foreground">{p.fornecedores?.name ?? '—'}</TableCell>
                <TableCell className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(p.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass-strong rounded-2xl">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editPart ? 'Editar Peça' : 'Nova Peça'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">SKU</label>
              <Input value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} className="bg-secondary/50 border-border text-foreground" />
              {!form.sku && <p className="text-[10px] text-destructive">Campo obrigatório</p>}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">NOME DA PEÇA</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary/50 border-border text-foreground" />
              {!form.name && <p className="text-[10px] text-destructive">Campo obrigatório</p>}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">TEMPO CICLO (SEGUNDOS)</label>
              <Input type="number" value={form.standard_cycle_time_seconds} onChange={e => setForm({ ...form, standard_cycle_time_seconds: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">CUSTO MATERIAL (R$)</label>
              <Input type="number" value={form.material_cost} onChange={e => setForm({ ...form, material_cost: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">FORNECEDOR</label>
              <Select value={form.supplier_id} onValueChange={v => setForm({ ...form, supplier_id: v })}>
                <SelectTrigger className="bg-secondary/50 border-border text-foreground"><SelectValue placeholder="Selecione fornecedor..." /></SelectTrigger>
                <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button onClick={save} className="w-full" disabled={!form.sku || !form.name}>Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SuppliersTab() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [editItem, setEditItem] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', contact_info: '', lead_time_days: 0 });

  const load = async () => {
    const { data } = await supabase.from('fornecedores').select('*').order('name');
    if (data) setSuppliers(data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditItem(null); setForm({ name: '', contact_info: '', lead_time_days: 0 }); setDialogOpen(true); };
  const openEdit = (s: any) => { setEditItem(s); setForm({ name: s.name, contact_info: s.contact_info ?? '', lead_time_days: s.lead_time_days ?? 0 }); setDialogOpen(true); };

  const save = async () => {
    if (editItem) {
      await supabase.from('fornecedores').update(form).eq('id', editItem.id);
    } else {
      await supabase.from('fornecedores').insert(form);
    }
    toast.success('Fornecedor salvo com sucesso!');
    setDialogOpen(false);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from('fornecedores').delete().eq('id', id);
    toast.success('Fornecedor removido!');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-mono text-lg text-foreground">Fornecedores</h2>
        <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
      </div>
      <div className="rounded-xl glass overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Nome</TableHead>
            <TableHead className="text-muted-foreground font-mono">Contato</TableHead>
            <TableHead className="text-muted-foreground font-mono">Lead Time (dias)</TableHead>
            <TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {suppliers.map(s => (
              <TableRow key={s.id} className="border-border">
                <TableCell className="text-foreground">{s.name}</TableCell>
                <TableCell className="text-foreground">{s.contact_info ?? '—'}</TableCell>
                <TableCell className="font-mono text-foreground">{s.lead_time_days}</TableCell>
                <TableCell className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(s.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass-strong rounded-2xl">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editItem ? 'Editar Fornecedor' : 'Novo Fornecedor'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">NOME DO FORNECEDOR</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary/50 border-border text-foreground" />
              {!form.name && <p className="text-[10px] text-destructive">Campo obrigatório</p>}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">CONTATO</label>
              <Input value={form.contact_info} onChange={e => setForm({ ...form, contact_info: e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">LEAD TIME (DIAS)</label>
              <Input type="number" value={form.lead_time_days} onChange={e => setForm({ ...form, lead_time_days: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <Button onClick={save} className="w-full" disabled={!form.name}>Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MachinesTab() {
  const [machines, setMachines] = useState<any[]>([]);
  const [editItem, setEditItem] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'prensa', hourly_goal: 100, current_oe_target: 85, hourly_machine_cost: 0 });
  const { hasRole } = useAuth();
  const canManage = hasRole('admin') || hasRole('engineer');

  const load = async () => {
    const { data } = await supabase.from('unidades_producao').select('*').order('name');
    if (data) setMachines(data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditItem(null); setForm({ name: '', type: 'prensa', hourly_goal: 100, current_oe_target: 85, hourly_machine_cost: 0 }); setDialogOpen(true); };
  const openEdit = (m: any) => { setEditItem(m); setForm({ name: m.name, type: m.type, hourly_goal: m.hourly_goal, current_oe_target: Number(m.current_oe_target), hourly_machine_cost: Number(m.hourly_machine_cost ?? 0) }); setDialogOpen(true); };

  const save = async () => {
    if (editItem) {
      await supabase.from('unidades_producao').update(form).eq('id', editItem.id);
    } else {
      await supabase.from('unidades_producao').insert(form);
    }
    toast.success('Máquina salva com sucesso!');
    setDialogOpen(false);
    load();
  };

  const toggleMaintenance = async (m: any) => {
    const newStatus = m.status === 'Maintenance' ? 'Stopped' : 'Maintenance';
    await supabase.from('unidades_producao').update({ status: newStatus }).eq('id', m.id);
    toast.success(newStatus === 'Maintenance' ? 'Modo manutenção ativado!' : 'Modo manutenção desativado!');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-mono text-lg text-foreground">Máquinas</h2>
        <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
      </div>
      <div className="rounded-xl glass overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Nome</TableHead>
            <TableHead className="text-muted-foreground font-mono">Tipo</TableHead>
            <TableHead className="text-muted-foreground font-mono">Meta/hr</TableHead>
            <TableHead className="text-muted-foreground font-mono">OEE Alvo</TableHead>
            <TableHead className="text-muted-foreground font-mono">Custo/hr</TableHead>
            <TableHead className="text-muted-foreground font-mono">Manutenção</TableHead>
            <TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {machines.map(m => (
              <TableRow key={m.id} className="border-border">
                <TableCell className="text-foreground">{m.name}</TableCell>
                <TableCell className="font-mono text-foreground uppercase">{m.type}</TableCell>
                <TableCell className="font-mono text-foreground">{m.hourly_goal}</TableCell>
                <TableCell className="font-mono text-foreground">{m.current_oe_target}%</TableCell>
                <TableCell className="font-mono text-foreground">R${Number(m.hourly_machine_cost ?? 0).toFixed(2)}</TableCell>
                <TableCell>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <Switch checked={m.status === 'Maintenance'} onCheckedChange={() => toggleMaintenance(m)} />
                      {m.status === 'Maintenance' && <Wrench className="h-4 w-4 text-accent" />}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass-strong rounded-2xl">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editItem ? 'Editar Máquina' : 'Nova Máquina'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">NOME DA MÁQUINA</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary/50 border-border text-foreground" />
              {!form.name && <p className="text-[10px] text-destructive">Campo obrigatório</p>}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">TIPO</label>
              <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                <SelectTrigger className="bg-secondary/50 border-border text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="prensa">Prensa</SelectItem>
                  <SelectItem value="cnc">CNC</SelectItem>
                  <SelectItem value="guilhotina">Guilhotina</SelectItem>
                  <SelectItem value="injetora">Injetora</SelectItem>
                  <SelectItem value="torno">Torno</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">META DE PRODUÇÃO (PEÇAS/HR)</label>
              <Input type="number" value={form.hourly_goal} onChange={e => setForm({ ...form, hourly_goal: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">EFICIÊNCIA DESEJADA (%)</label>
              <Input type="number" value={form.current_oe_target} onChange={e => setForm({ ...form, current_oe_target: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">CUSTO HORA (R$/HR)</label>
              <Input type="number" value={form.hourly_machine_cost} onChange={e => setForm({ ...form, hourly_machine_cost: +e.target.value })} className="bg-secondary/50 border-border text-foreground" />
            </div>
            <Button onClick={save} className="w-full" disabled={!form.name}>Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HistoryTab() {
  const [records, setRecords] = useState<any[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = async () => {
    let query = supabase.from('apontamentos').select('*, unidades_producao(name), catalogo_pecas(sku, name)').order('start_time', { ascending: false }).limit(100);
    if (dateFrom) query = query.gte('start_time', new Date(dateFrom).toISOString());
    if (dateTo) query = query.lte('start_time', new Date(dateTo + 'T23:59:59').toISOString());
    const { data } = await query;
    if (data) setRecords(data);
  };
  useEffect(() => { load(); }, []);

  const printPDF = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const rows = records.map(r => `
      <tr>
        <td>${r.unidades_producao?.name ?? '—'}</td>
        <td>${r.catalogo_pecas?.sku ?? '—'}</td>
        <td>${r.qty_ok}</td>
        <td>${r.qty_nok}</td>
        <td>${r.efficiency_percentage ? Number(r.efficiency_percentage).toFixed(1) + '%' : '—'}</td>
        <td>${new Date(r.start_time).toLocaleString('pt-BR')}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <html><head><title>Histórico de Produção</title>
      <style>
        body { font-family: 'Courier New', monospace; background: #fff; color: #000; padding: 20px; }
        h1 { font-size: 18px; border-bottom: 2px solid #000; padding-bottom: 8px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
        th, td { border: 1px solid #333; padding: 6px 8px; text-align: left; }
        th { background: #222; color: #fff; }
        .meta { font-size: 11px; color: #666; margin-top: 4px; }
        @media print { body { padding: 0; } }
      </style></head><body>
        <h1>RELATÓRIO DE PRODUÇÃO — INDUSTRIAL MONITOR</h1>
        <p class="meta">Gerado em: ${new Date().toLocaleString('pt-BR')}${dateFrom ? ` | De: ${dateFrom}` : ''}${dateTo ? ` | Até: ${dateTo}` : ''}</p>
        <table>
          <thead><tr><th>Máquina</th><th>Peça</th><th>OK</th><th>NOK</th><th>Eficiência</th><th>Data</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2 className="font-mono text-lg text-foreground">Histórico de Produção</h2>
        <Button onClick={printPDF} variant="outline" size="sm" className="border-border">
          <Printer className="h-4 w-4 mr-1" /> Imprimir PDF
        </Button>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-auto bg-secondary/50 border-border text-foreground" />
        <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-auto bg-secondary/50 border-border text-foreground" />
        <Button onClick={load} variant="outline" className="border-border">Filtrar</Button>
      </div>
      <div className="rounded-xl glass overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Máquina</TableHead>
            <TableHead className="text-muted-foreground font-mono">Peça</TableHead>
            <TableHead className="text-muted-foreground font-mono">OK</TableHead>
            <TableHead className="text-muted-foreground font-mono">NOK</TableHead>
            <TableHead className="text-muted-foreground font-mono">Eficiência</TableHead>
            <TableHead className="text-muted-foreground font-mono">Data</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {records.map(r => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-foreground">{r.unidades_producao?.name}</TableCell>
                <TableCell className="text-foreground">{r.catalogo_pecas?.sku}</TableCell>
                <TableCell className="font-mono text-primary">{r.qty_ok}</TableCell>
                <TableCell className="font-mono text-destructive">{r.qty_nok}</TableCell>
                <TableCell className="font-mono text-foreground">{r.efficiency_percentage ? `${Number(r.efficiency_percentage).toFixed(1)}%` : '—'}</TableCell>
                <TableCell className="font-mono text-muted-foreground text-xs">{new Date(r.start_time).toLocaleString('pt-BR')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CostTab() {
  const [data, setData] = useState<any>(null);
  const [machines, setMachines] = useState<any[]>([]);

  useEffect(() => {
    calculatePlantOEE().then(setData);
    supabase.from('unidades_producao').select('id, name').then(({ data }) => { if (data) setMachines(data); });
  }, []);

  if (!data) return <p className="text-muted-foreground font-mono text-center py-8">Carregando...</p>;

  const getMachineName = (id: string) => machines.find(m => m.id === id)?.name ?? id.slice(0, 8);

  return (
    <div className="space-y-4">
      <h2 className="font-mono text-lg text-foreground">Custo de Inatividade</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass rounded-2xl border-destructive/30">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-destructive flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> CUSTO TOTAL PARADA</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold font-mono text-destructive">R${data.costOfInactivity.toFixed(0)}</p></CardContent>
        </Card>
        <Card className="glass rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-muted-foreground">TEMPO TOTAL PARADO</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold font-mono text-accent">{data.totalDowntimeMin.toFixed(0)} min</p></CardContent>
        </Card>
        <Card className="glass rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-muted-foreground">PRINCIPAL MOTIVO</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold font-mono text-foreground">{data.topDowntimeReason}</p></CardContent>
        </Card>
      </div>

      <Card className="glass rounded-2xl">
        <CardHeader><CardTitle className="font-mono text-sm text-card-foreground">Detalhamento por Máquina</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border overflow-auto">
            <Table>
              <TableHeader><TableRow className="border-border">
                <TableHead className="text-muted-foreground font-mono">Máquina</TableHead>
                <TableHead className="text-muted-foreground font-mono">Parada (min)</TableHead>
                <TableHead className="text-muted-foreground font-mono">Custo (R$)</TableHead>
                <TableHead className="text-muted-foreground font-mono">OEE</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {data.machineOEEs?.map((m: any) => (
                  <TableRow key={m.machineId} className="border-border">
                    <TableCell className="font-mono text-foreground">{getMachineName(m.machineId)}</TableCell>
                    <TableCell className="font-mono text-accent">{m.downtimeMin.toFixed(0)}</TableCell>
                    <TableCell className="font-mono text-destructive">R${m.costOfInactivity.toFixed(0)}</TableCell>
                    <TableCell className="font-mono text-foreground">{m.oee.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Management() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">GESTÃO & ENGENHARIA</h1>
      <Tabs defaultValue="machines" className="space-y-4">
        <TabsList className="bg-muted/50 flex-wrap">
          <TabsTrigger value="machines" className="font-mono data-[state=active]:bg-card">Máquinas</TabsTrigger>
          <TabsTrigger value="parts" className="font-mono data-[state=active]:bg-card">Peças</TabsTrigger>
          <TabsTrigger value="suppliers" className="font-mono data-[state=active]:bg-card">Fornecedores</TabsTrigger>
          <TabsTrigger value="history" className="font-mono data-[state=active]:bg-card">Histórico</TabsTrigger>
          <TabsTrigger value="costs" className="font-mono data-[state=active]:bg-card">Custos</TabsTrigger>
        </TabsList>
        <TabsContent value="machines"><MachinesTab /></TabsContent>
        <TabsContent value="parts"><PartsTab /></TabsContent>
        <TabsContent value="suppliers"><SuppliersTab /></TabsContent>
        <TabsContent value="history"><HistoryTab /></TabsContent>
        <TabsContent value="costs"><CostTab /></TabsContent>
      </Tabs>
    </div>
  );
}
