# Industrial Bright Eye

**Industrial Bright Eye** é um sistema completo de gestão industrial (OEE, Digital Twin, Terminal de Operador) com padrão SCADA moderno, construído com React, TypeScript e Tailwind CSS, e backend integrado via Supabase. É a solução premium para digitalização do chão de fábrica (Indústria 4.0).

[![React](https://img.shields.io/badge/React-18.2-blue?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?logo=vite)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?logo=supabase)](https://supabase.com/)

- **Digital Twin 3D** — Visualização em tempo real do chão de fábrica.
- **Cálculo de OEE em Tempo Real** — Monitoramento de Disponibilidade, Performance e Qualidade.
- **Terminal de Operador Dinâmico** — Controle ágil de estados da máquina (Setup, Manutenção, Produção) e apontamento de refugo.
- **Painéis Gerenciais (Management)** — Controle de usuários e visão macro da fábrica.
- **Design High-Tech Premium** — Tema *Cyber-Industrial* voltado para operações SCADA de alto nível (fácil legibilidade, dark mode e feedback visual por neon).

---

### Arquitetura de Software e Negócios
O sistema é segmentado em **Módulos de Acesso**:
1. **Operator Terminal**: Para uso do operador em IHM de chão de fábrica.
2. **Management Dashboard**: Para líderes de linha e engenheiros de produção.
3. **Owner Dashboard**: Visão macro de negócio (KPIs e OEE consolidado).
4. **Digital Twin**: Mapa interativo para salas de controle.

---

### 1. Requisitos e Dependências
Certifique-se de ter Node.js instalado na máquina.
```bash
npm install
```

### 2. Configuração de Banco de Dados (Supabase)
Certifique-se de ter as credenciais do Supabase configuradas localmente. No código, o sistema lê variáveis de ambiente que apontam para o banco.

Para implantar em um novo cliente, o script de tabelas principal deve conter as coleções `unidades_producao` (ID, nome, status, metas) e `apontamentos` (ID da máquina, timestamp, status, peças boas/ruins).

### 3. Rodar o servidor de desenvolvimento
```bash
npm run dev
```

Acesse o endereço local indicado no terminal para usar o sistema.

---

## Estrutura do Projeto
```text
industrial-bright-eye/
├── src/
│   ├── components/       # Componentes compartilhados (Layout, FactoryFloor3D)
│   ├── hooks/            # Regras de Negócio, Cálculo de OEE e Simulador de Dados
│   ├── pages/            # Interfaces isoladas (Operator, DigitalTwin, Management)
│   ├── integrations/     # Cliente do Supabase
│   ├── index.css         # Design System Global (Tokens)
│   └── App.tsx           # Roteamento e Proteção de Autenticação
├── tailwind.config.ts    # Configuração de Temas e Animações
├── vite.config.ts        # Setup do Bundler
└── package.json          # Dependências
```

---

## Riscos Conhecidos e Mitigações
| Risco | Mitigação |
|---|---|
| Latência na sincronização de estado | Uso de `supabase.channel('realtime')` contorna atrasos, exigindo boa conectividade no ambiente fabril. |
| Peso computacional do Digital Twin | Os elementos 3D ou representativos de planta são desenhados de forma otimizada usando CSS/React standard em vez de engines pesadas como Three.js para garantir carregamento instantâneo. |
