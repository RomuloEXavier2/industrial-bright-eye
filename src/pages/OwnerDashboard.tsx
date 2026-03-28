import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Share2, TrendingUp, Activity, CheckCircle, AlertTriangle } from 'lucide-react';
import { calculatePlantOEE, oeeColor, type PlantOEE } from '@/hooks/useOEE';

export default function OwnerDashboard() {
  const [data, setData] = useState<PlantOEE | null>(null);

  useEffect(() => {
    calculatePlantOEE().then(setData);
    const channel = supabase.channel('owner-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apontamentos' }, () => calculatePlantOEE().then(setData))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos_parada' }, () => calculatePlantOEE().then(setData))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  if (!data) return <div className="flex items-center justify-center min-h-[50vh]"><span className="text-muted-foreground font-mono">Carregando...</span></div>;

  const profit = data.estimatedRevenue - data.estimatedCost;
  const oeeClr = oeeColor(data.oee);

  const shareWhatsApp = () => {
    const today = new Date().toLocaleDateString('pt-BR');
    const msg = `📊 *Relatório Diário — ${today}*
━━━━━━━━━━━━━━━
🏭 *OEE Global: ${data.oee.toFixed(1)}%*

📈 Disponibilidade: ${data.availability.toFixed(1)}%
⚡ Performance: ${data.performance.toFixed(1)}%
✅ Qualidade: ${data.quality.toFixed(1)}%

📦 Peças Boas: ${data.totalOk}
❌ Defeitos: ${data.totalNok}
⏱ Tempo Parado: ${data.totalDowntimeMin.toFixed(0)} min
🔧 Principal Motivo: ${data.topDowntimeReason}

💰 Receita Est.: R$${data.estimatedRevenue.toFixed(0)}
💸 Custo Est.: R$${data.estimatedCost.toFixed(0)}
🚫 Custo Inatividade: R$${data.costOfInactivity.toFixed(0)}
📊 Lucro Est.: R$${profit.toFixed(0)}
━━━━━━━━━━━━━━━
_MYND Monitor_`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">VISÃO EXECUTIVA</h1>

      <Card className="glass rounded-2xl">
        <CardContent className="pt-8 pb-8 text-center">
          <p className="text-xs font-mono text-muted-foreground tracking-widest">OEE DA PLANTA</p>
          <p className={`text-7xl font-bold font-mono ${oeeClr} mt-2`}>{data.oee.toFixed(1)}%</p>
          <div className="flex justify-center gap-8 mt-6">
            <div className="text-center">
              <Activity className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs font-mono text-muted-foreground">DISP</p>
              <p className={`text-lg font-mono font-bold ${oeeColor(data.availability)}`}>{data.availability.toFixed(1)}%</p>
            </div>
            <div className="text-center">
              <TrendingUp className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs font-mono text-muted-foreground">PERF</p>
              <p className={`text-lg font-mono font-bold ${oeeColor(data.performance)}`}>{data.performance.toFixed(1)}%</p>
            </div>
            <div className="text-center">
              <CheckCircle className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs font-mono text-muted-foreground">QUAL</p>
              <p className={`text-lg font-mono font-bold ${oeeColor(data.quality)}`}>{data.quality.toFixed(1)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className="glass rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-muted-foreground">RECEITA BRUTA</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold font-mono text-primary animate-oee-glow" style={{color: 'hsl(var(--primary))'}}>R${data.estimatedRevenue.toFixed(0)}</p></CardContent>
        </Card>
        <Card className="glass rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-muted-foreground">CUSTO TOTAL</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold font-mono text-destructive">R${data.estimatedCost.toFixed(0)}</p></CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="glass rounded-2xl border-primary/30">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-primary">💰 LUCRO LÍQUIDO</CardTitle></CardHeader>
          <CardContent>
            <p className={`text-3xl font-bold font-mono ${profit >= 0 ? 'text-primary' : 'text-destructive'}`} style={{textShadow: profit >= 0 ? '0 0 20px hsl(142 71% 45% / 0.5)' : '0 0 20px hsl(0 72% 51% / 0.5)'}}>R${profit.toFixed(0)}</p>
            <p className="text-[10px] font-mono text-muted-foreground mt-1">Receita - Custo Material - Custo Máquina</p>
          </CardContent>
        </Card>
        <Card className="glass rounded-2xl border-destructive/30">
          <CardHeader className="pb-2"><CardTitle className="text-xs font-mono text-destructive flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> CUSTO INATIVIDADE</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold font-mono text-destructive" style={{textShadow: '0 0 20px hsl(0 72% 51% / 0.4)'}}>R${data.costOfInactivity.toFixed(0)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="glass rounded-2xl">
          <CardContent className="pt-4 text-center">
            <p className="text-xs font-mono text-muted-foreground">BOAS</p>
            <p className="text-xl font-bold font-mono text-primary">{data.totalOk}</p>
          </CardContent>
        </Card>
        <Card className="glass rounded-2xl">
          <CardContent className="pt-4 text-center">
            <p className="text-xs font-mono text-muted-foreground">DEFEITOS</p>
            <p className="text-xl font-bold font-mono text-destructive">{data.totalNok}</p>
          </CardContent>
        </Card>
        <Card className="glass rounded-2xl">
          <CardContent className="pt-4 text-center">
            <p className="text-xs font-mono text-muted-foreground">PARADA</p>
            <p className="text-xl font-bold font-mono text-accent">{data.totalDowntimeMin.toFixed(0)}m</p>
          </CardContent>
        </Card>
      </div>

      <Card className="glass rounded-2xl">
        <CardContent className="pt-4 text-center">
          <p className="text-xs font-mono text-muted-foreground">PRINCIPAL MOTIVO DE PARADA</p>
          <p className="text-lg font-bold font-mono text-accent mt-1">{data.topDowntimeReason}</p>
        </CardContent>
      </Card>

      <Button onClick={shareWhatsApp} className="w-full h-14 text-lg bg-primary text-primary-foreground">
        <Share2 className="mr-2 h-5 w-5" /> Compartilhar Relatório no WhatsApp
      </Button>
    </div>
  );
}
