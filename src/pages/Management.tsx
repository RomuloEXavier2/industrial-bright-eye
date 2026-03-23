import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2 } from 'lucide-react';

// ---- Parts Management ----
function PartsTab() {
  const [parts, setParts] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [editPart, setEditPart] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ sku: '', name: '', standard_cycle_time_seconds: 60, material_cost: 0, supplier_id: '' });

  const load = async () => {
    const { data } = await supabase.from('catalogo_pecas').select('*, fornecedores(name)').order('name');
    if (data) setParts(data);
    const { data: s } = await supabase.from('fornecedores').select('id, name');
    if (s) setSuppliers(s);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditPart(null); setForm({ sku: '', name: '', standard_cycle_time_seconds: 60, material_cost: 0, supplier_id: '' }); setDialogOpen(true); };
  const openEdit = (p: any) => { setEditPart(p); setForm({ sku: p.sku, name: p.name, standard_cycle_time_seconds: p.standard_cycle_time_seconds, material_cost: p.material_cost, supplier_id: p.supplier_id ?? '' }); setDialogOpen(true); };

  const save = async () => {
    const payload = { ...form, supplier_id: form.supplier_id || null };
    if (editPart) {
      const { error } = await supabase.from('catalogo_pecas').update(payload).eq('id', editPart.id);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from('catalogo_pecas').insert(payload);
      if (error) { toast.error(error.message); return; }
    }
    toast.success('Saved!');
    setDialogOpen(false);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from('catalogo_pecas').delete().eq('id', id);
    toast.success('Deleted');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-mono text-lg text-foreground">Parts Catalog</h2>
        <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Part</Button>
      </div>
      <div className="rounded-lg border border-border overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">SKU</TableHead>
            <TableHead className="text-muted-foreground font-mono">Name</TableHead>
            <TableHead className="text-muted-foreground font-mono">Cycle (s)</TableHead>
            <TableHead className="text-muted-foreground font-mono">Cost</TableHead>
            <TableHead className="text-muted-foreground font-mono">Supplier</TableHead>
            <TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {parts.map(p => (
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
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editPart ? 'Edit Part' : 'New Part'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="SKU" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input type="number" placeholder="Cycle time (s)" value={form.standard_cycle_time_seconds} onChange={e => setForm({ ...form, standard_cycle_time_seconds: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input type="number" placeholder="Material cost" value={form.material_cost} onChange={e => setForm({ ...form, material_cost: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Select value={form.supplier_id} onValueChange={v => setForm({ ...form, supplier_id: v })}>
              <SelectTrigger className="bg-secondary border-border text-foreground"><SelectValue placeholder="Select supplier..." /></SelectTrigger>
              <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={save} className="w-full">Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Suppliers Management ----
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
    toast.success('Saved!');
    setDialogOpen(false);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from('fornecedores').delete().eq('id', id);
    toast.success('Deleted');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-mono text-lg text-foreground">Suppliers</h2>
        <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Supplier</Button>
      </div>
      <div className="rounded-lg border border-border overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Name</TableHead>
            <TableHead className="text-muted-foreground font-mono">Contact</TableHead>
            <TableHead className="text-muted-foreground font-mono">Lead Time (days)</TableHead>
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
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editItem ? 'Edit Supplier' : 'New Supplier'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input placeholder="Contact info" value={form.contact_info} onChange={e => setForm({ ...form, contact_info: e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input type="number" placeholder="Lead time (days)" value={form.lead_time_days} onChange={e => setForm({ ...form, lead_time_days: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Button onClick={save} className="w-full">Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Machines Management ----
function MachinesTab() {
  const [machines, setMachines] = useState<any[]>([]);
  const [editItem, setEditItem] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'prensa', hourly_goal: 100, current_oe_target: 85, hourly_machine_cost: 0 });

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
    toast.success('Saved!');
    setDialogOpen(false);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-mono text-lg text-foreground">Machines</h2>
        <Button onClick={openNew} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Machine</Button>
      </div>
      <div className="rounded-lg border border-border overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Name</TableHead>
            <TableHead className="text-muted-foreground font-mono">Type</TableHead>
            <TableHead className="text-muted-foreground font-mono">Goal/hr</TableHead>
            <TableHead className="text-muted-foreground font-mono">OEE Target</TableHead>
            <TableHead className="text-muted-foreground font-mono">Cost/hr</TableHead>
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
                  <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle className="text-card-foreground font-mono">{editItem ? 'Edit Machine' : 'New Machine'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-secondary border-border text-foreground" />
            <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
              <SelectTrigger className="bg-secondary border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="prensa">Prensa</SelectItem>
                <SelectItem value="cnc">CNC</SelectItem>
                <SelectItem value="guilhotina">Guilhotina</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" placeholder="Hourly goal" value={form.hourly_goal} onChange={e => setForm({ ...form, hourly_goal: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input type="number" placeholder="OEE Target %" value={form.current_oe_target} onChange={e => setForm({ ...form, current_oe_target: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Input type="number" placeholder="Machine cost/hr (R$)" value={form.hourly_machine_cost} onChange={e => setForm({ ...form, hourly_machine_cost: +e.target.value })} className="bg-secondary border-border text-foreground" />
            <Button onClick={save} className="w-full">Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Production History ----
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

  return (
    <div className="space-y-4">
      <h2 className="font-mono text-lg text-foreground">Production History</h2>
      <div className="flex gap-2 flex-wrap">
        <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-auto bg-secondary border-border text-foreground" />
        <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-auto bg-secondary border-border text-foreground" />
        <Button onClick={load} variant="outline" className="border-border">Filter</Button>
      </div>
      <div className="rounded-lg border border-border overflow-auto">
        <Table>
          <TableHeader><TableRow className="border-border">
            <TableHead className="text-muted-foreground font-mono">Machine</TableHead>
            <TableHead className="text-muted-foreground font-mono">Part</TableHead>
            <TableHead className="text-muted-foreground font-mono">OK</TableHead>
            <TableHead className="text-muted-foreground font-mono">NOK</TableHead>
            <TableHead className="text-muted-foreground font-mono">Efficiency</TableHead>
            <TableHead className="text-muted-foreground font-mono">Date</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {records.map(r => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-foreground">{r.unidades_producao?.name}</TableCell>
                <TableCell className="text-foreground">{r.catalogo_pecas?.sku}</TableCell>
                <TableCell className="font-mono text-primary">{r.qty_ok}</TableCell>
                <TableCell className="font-mono text-destructive">{r.qty_nok}</TableCell>
                <TableCell className="font-mono text-foreground">{r.efficiency_percentage ? `${Number(r.efficiency_percentage).toFixed(1)}%` : '—'}</TableCell>
                <TableCell className="font-mono text-muted-foreground text-xs">{new Date(r.start_time).toLocaleString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function Management() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">GESTÃO & ENGENHARIA</h1>
      <Tabs defaultValue="machines" className="space-y-4">
        <TabsList className="bg-muted">
          <TabsTrigger value="machines" className="font-mono data-[state=active]:bg-card">Machines</TabsTrigger>
          <TabsTrigger value="parts" className="font-mono data-[state=active]:bg-card">Parts</TabsTrigger>
          <TabsTrigger value="suppliers" className="font-mono data-[state=active]:bg-card">Suppliers</TabsTrigger>
          <TabsTrigger value="history" className="font-mono data-[state=active]:bg-card">History</TabsTrigger>
        </TabsList>
        <TabsContent value="machines"><MachinesTab /></TabsContent>
        <TabsContent value="parts"><PartsTab /></TabsContent>
        <TabsContent value="suppliers"><SuppliersTab /></TabsContent>
        <TabsContent value="history"><HistoryTab /></TabsContent>
      </Tabs>
    </div>
  );
}
