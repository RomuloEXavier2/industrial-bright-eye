ALTER TABLE unidades_producao DROP CONSTRAINT unidades_producao_type_check;
ALTER TABLE unidades_producao ADD CONSTRAINT unidades_producao_type_check CHECK (type = ANY (ARRAY['prensa','cnc','guilhotina','torno','injetora','solda']));
