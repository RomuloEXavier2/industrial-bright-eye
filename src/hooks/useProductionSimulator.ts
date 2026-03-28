import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Simulates live production: every 3 seconds, for each Active machine,
 * inserts a small apontamento record with random qty_ok (1-5).
 * This creates the "heartbeat" effect on the dashboard counters.
 */
export function useProductionSimulator(enabled: boolean = true) {
  const running = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    const simulate = async () => {
      if (running.current) return;
      running.current = true;

      try {
        const { data: session } = await supabase.auth.getSession();
        const userId = session?.session?.user?.id;
        if (!userId) { running.current = false; return; }

        const { data: machines } = await supabase
          .from('unidades_producao')
          .select('id')
          .eq('status', 'Active');

        if (!machines || machines.length === 0) { running.current = false; return; }

        const { data: parts } = await supabase
          .from('catalogo_pecas')
          .select('id, standard_cycle_time_seconds')
          .limit(10);

        if (!parts || parts.length === 0) { running.current = false; return; }

        const now = new Date();
        const inserts = machines.map((m) => {
          const part = parts[Math.floor(Math.random() * parts.length)];
          const qtyOk = Math.floor(Math.random() * 5) + 1;
          const qtyNok = Math.random() < 0.15 ? 1 : 0;
          const cycleSec = part.standard_cycle_time_seconds || 60;
          const durationSec = cycleSec * (qtyOk + qtyNok);
          const startTime = new Date(now.getTime() - durationSec * 1000);

          return {
            machine_id: m.id,
            part_id: part.id,
            user_id: userId,
            qty_ok: qtyOk,
            qty_nok: qtyNok,
            start_time: startTime.toISOString(),
            end_time: now.toISOString(),
            calculated_cycle_time_seconds: cycleSec,
            efficiency_percentage: Math.round((qtyOk / (qtyOk + qtyNok)) * 100),
          };
        });

        await supabase.from('apontamentos').insert(inserts);
        console.log(`[Simulator] Inserted ${inserts.length} production records`);
      } catch (err) {
        console.error('[Simulator] Error:', err);
      }

      running.current = false;
    };

    const interval = setInterval(simulate, 3000);
    return () => clearInterval(interval);
  }, [enabled]);
}
