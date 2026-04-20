-- Schema definitions for Industrial Bright Eye (Supabase)
-- Deploy this script in your Supabase SQL Editor.

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table: unidades_producao (Machines / Work centers)
CREATE TABLE public.unidades_producao (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'Stopped',
  hourly_goal integer NOT NULL DEFAULT 100,
  current_oe_target numeric NOT NULL DEFAULT 85.0,
  hourly_machine_cost numeric,
  created_at timestamp with time zone DEFAULT now()
);

-- Table: apontamentos (Production records / Logs)
CREATE TABLE public.apontamentos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_id uuid REFERENCES public.unidades_producao(id) ON DELETE CASCADE,
  timestamp timestamp with time zone DEFAULT now(),
  status text NOT NULL,
  ok_parts integer DEFAULT 0,
  nok_parts integer DEFAULT 0,
  downtime_minutes numeric DEFAULT 0,
  created_at timestamp with time zone DEFAULT now()
);

-- Note: In a real-world scenario, you should also enable RLS (Row Level Security)
-- and configure policies according to the roles ('admin', 'operator', 'manager').
