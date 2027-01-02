export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_lockouts: {
        Row: {
          created_at: string
          email: string
          failed_attempts: number
          id: string
          last_failed_attempt: string | null
          locked_until: string | null
          lockout_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          failed_attempts?: number
          id?: string
          last_failed_attempt?: string | null
          locked_until?: string | null
          lockout_count?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          failed_attempts?: number
          id?: string
          last_failed_attempt?: string | null
          locked_until?: string | null
          lockout_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      acesso_auditoria: {
        Row: {
          acao: string
          antes: Json | null
          ator_user_id: string | null
          colaborador_id: string | null
          criado_em: string
          depois: Json | null
          entidade: string
          entidade_id: string | null
          id: number
          origem: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          ator_user_id?: string | null
          colaborador_id?: string | null
          criado_em?: string
          depois?: Json | null
          entidade: string
          entidade_id?: string | null
          id?: number
          origem?: string | null
          tenant_id?: string | null
        }
        Update: {
          acao?: string
          antes?: Json | null
          ator_user_id?: string | null
          colaborador_id?: string | null
          criado_em?: string
          depois?: Json | null
          entidade?: string
          entidade_id?: string | null
          id?: number
          origem?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      acesso_delegacao: {
        Row: {
          criado_em: string
          de_colaborador: string
          fim: string
          id: string
          inicio: string
          papeis: string[]
          para_colaborador: string
          revogada_em: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          de_colaborador: string
          fim: string
          id?: string
          inicio?: string
          papeis?: string[]
          para_colaborador: string
          revogada_em?: string | null
        }
        Update: {
          criado_em?: string
          de_colaborador?: string
          fim?: string
          id?: string
          inicio?: string
          papeis?: string[]
          para_colaborador?: string
          revogada_em?: string | null
        }
        Relationships: []
      }
      acesso_papeis: {
        Row: {
          ativo: boolean
          atualizado_em: string
          colaborador_id: string
          desde: string | null
          id: string
          origem_evento_id: string | null
          papel: string
          sistema: string
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          colaborador_id: string
          desde?: string | null
          id?: string
          origem_evento_id?: string | null
          papel: string
          sistema: string
          valido_ate?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          colaborador_id?: string
          desde?: string | null
          id?: string
          origem_evento_id?: string | null
          papel?: string
          sistema?: string
          valido_ate?: string | null
        }
        Relationships: []
      }
      acesso_usuario: {
        Row: {
          ativo: boolean
          atualizado_em: string
          auth_user_id: string | null
          cargo_id: string | null
          chefe_id: string | null
          colaborador_id: string
          departamento_id: string | null
          dp_atualizado_em: string | null
          dp_colaborador_id: string | null
          email: string
          situacao: string | null
          time_id: string | null
          user_id: string | null
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          auth_user_id?: string | null
          cargo_id?: string | null
          chefe_id?: string | null
          colaborador_id: string
          departamento_id?: string | null
          dp_atualizado_em?: string | null
          dp_colaborador_id?: string | null
          email: string
          situacao?: string | null
          time_id?: string | null
          user_id?: string | null
          valido_ate?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          auth_user_id?: string | null
          cargo_id?: string | null
          chefe_id?: string | null
          colaborador_id?: string
          departamento_id?: string | null
          dp_atualizado_em?: string | null
          dp_colaborador_id?: string | null
          email?: string
          situacao?: string | null
          time_id?: string | null
          user_id?: string | null
          valido_ate?: string | null
        }
        Relationships: []
      }
      active_sessions: {
        Row: {
          created_at: string
          device_info: Json | null
          expires_at: string
          id: string
          ip_address: string | null
          last_activity: string
          session_token: string
          tenant_id: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_info?: Json | null
          expires_at: string
          id?: string
          ip_address?: string | null
          last_activity?: string
          session_token: string
          tenant_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: Json | null
          expires_at?: string
          id?: string
          ip_address?: string | null
          last_activity?: string
          session_token?: string
          tenant_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alcada_dd135_regras_copia: {
        Row: {
          ativo_antes: boolean | null
          ativo_depois: boolean | null
          escalacao_automatica_antes: boolean | null
          escalacao_automatica_depois: boolean | null
          escalacao_para_antes: string | null
          escalacao_para_depois: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          ativo_antes?: boolean | null
          ativo_depois?: boolean | null
          escalacao_automatica_antes?: boolean | null
          escalacao_automatica_depois?: boolean | null
          escalacao_para_antes?: string | null
          escalacao_para_depois?: string | null
          id: string
        }
        Update: {
          ativo_antes?: boolean | null
          ativo_depois?: boolean | null
          escalacao_automatica_antes?: boolean | null
          escalacao_automatica_depois?: boolean | null
          escalacao_para_antes?: string | null
          escalacao_para_depois?: string | null
          id?: string
        }
        Relationships: []
      }
      alert_subscriptions: {
        Row: {
          alert_type: string | null
          channel: string
          created_at: string
          email: string | null
          enabled: boolean
          id: string
          min_severity: string
          slack_webhook_url: string | null
          snoozed_until: string | null
          updated_at: string
          user_id: string
          webhook_secret: string | null
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          alert_type?: string | null
          channel?: string
          created_at?: string
          email?: string | null
          enabled?: boolean
          id?: string
          min_severity?: string
          slack_webhook_url?: string | null
          snoozed_until?: string | null
          updated_at?: string
          user_id: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Update: {
          alert_type?: string | null
          channel?: string
          created_at?: string
          email?: string | null
          enabled?: boolean
          id?: string
          min_severity?: string
          slack_webhook_url?: string | null
          snoozed_until?: string | null
          updated_at?: string
          user_id?: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Relationships: []
      }
      allowed_countries: {
        Row: {
          added_at: string
          added_by: string | null
          country_code: string
          country_name: string
          id: string
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          country_code: string
          country_name: string
          id?: string
          is_active?: boolean
        }
        Update: {
          added_at?: string
          added_by?: string | null
          country_code?: string
          country_name?: string
          id?: string
          is_active?: boolean
        }
        Relationships: []
      }
      approval_delegations: {
        Row: {
          ativo: boolean
          categorias_permitidas: Json | null
          created_at: string
          data_fim: string
          data_inicio: string
          delegado_id: string
          delegante_id: string
          id: string
          motivo: string | null
          organization_id: string | null
          tenant_id: string
          updated_at: string
          valor_maximo: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categorias_permitidas?: Json | null
          created_at?: string
          data_fim: string
          data_inicio?: string
          delegado_id: string
          delegante_id: string
          id?: string
          motivo?: string | null
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
          valor_maximo?: number | null
        }
        Update: {
          ativo?: boolean
          categorias_permitidas?: Json | null
          created_at?: string
          data_fim?: string
          data_inicio?: string
          delegado_id?: string
          delegante_id?: string
          id?: string
          motivo?: string | null
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
          valor_maximo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_delegations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_delegations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_history: {
        Row: {
          acao: string
          created_at: string
          detalhes: Json | null
          id: string
          solicitacao_id: string | null
          step_id: string | null
          tenant_id: string
          usuario_id: string | null
          usuario_nome: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          detalhes?: Json | null
          id?: string
          solicitacao_id?: string | null
          step_id?: string | null
          tenant_id: string
          usuario_id?: string | null
          usuario_nome?: string | null
          workflow_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string
          detalhes?: Json | null
          id?: string
          solicitacao_id?: string | null
          step_id?: string | null
          tenant_id?: string
          usuario_id?: string | null
          usuario_nome?: string | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_history_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_history_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "approval_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_history_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_rules: {
        Row: {
          aprovadores: NonNullable<Json>
          ativo: boolean
          categoria_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          descricao: string | null
          escalacao_automatica: boolean
          escalacao_para: string | null
          id: string
          niveis_aprovacao: number
          nome: string
          organization_id: string | null
          prioridade: number
          requer_unanimidade: boolean
          tempo_limite_horas: number
          tenant_id: string
          updated_at: string
          valor_max: number
          valor_min: number
        }
        ComputedFields: never
        Insert: {
          aprovadores?: NonNullable<Json>
          ativo?: boolean
          categoria_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          escalacao_automatica?: boolean
          escalacao_para?: string | null
          id?: string
          niveis_aprovacao?: number
          nome: string
          organization_id?: string | null
          prioridade?: number
          requer_unanimidade?: boolean
          tempo_limite_horas?: number
          tenant_id: string
          updated_at?: string
          valor_max?: number
          valor_min?: number
        }
        Update: {
          aprovadores?: NonNullable<Json>
          ativo?: boolean
          categoria_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          escalacao_automatica?: boolean
          escalacao_para?: string | null
          id?: string
          niveis_aprovacao?: number
          nome?: string
          organization_id?: string | null
          prioridade?: number
          requer_unanimidade?: boolean
          tempo_limite_horas?: number
          tenant_id?: string
          updated_at?: string
          valor_max?: number
          valor_min?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_rules_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rules_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_steps: {
        Row: {
          aprovador_efetivo_id: string | null
          aprovador_id: string
          comentario: string | null
          created_at: string
          decidido_em: string | null
          delegacao_id: string | null
          etapa: number
          id: string
          lembrete_enviado: boolean
          notificado_em: string | null
          organization_id: string | null
          prazo_limite: string | null
          status: string
          tenant_id: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          aprovador_efetivo_id?: string | null
          aprovador_id: string
          comentario?: string | null
          created_at?: string
          decidido_em?: string | null
          delegacao_id?: string | null
          etapa?: number
          id?: string
          lembrete_enviado?: boolean
          notificado_em?: string | null
          organization_id?: string | null
          prazo_limite?: string | null
          status?: string
          tenant_id: string
          workflow_id: string
        }
        Update: {
          aprovador_efetivo_id?: string | null
          aprovador_id?: string
          comentario?: string | null
          created_at?: string
          decidido_em?: string | null
          delegacao_id?: string | null
          etapa?: number
          id?: string
          lembrete_enviado?: boolean
          notificado_em?: string | null
          organization_id?: string | null
          prazo_limite?: string | null
          status?: string
          tenant_id?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_steps_delegacao_id_fkey"
            columns: ["delegacao_id"]
            isOneToOne: false
            referencedRelation: "approval_delegations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_steps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_steps_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflows: {
        Row: {
          categoria_id: string | null
          created_at: string
          escalado_em: string | null
          escalado_para: string | null
          etapa_atual: number
          id: string
          motivo_sem_alcada: string | null
          organization_id: string | null
          prazo_limite: string | null
          rule_id: string | null
          sem_alcada_registrado_por: string | null
          solicitacao_id: string | null
          status: string
          tenant_id: string
          total_etapas: number
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          created_at?: string
          escalado_em?: string | null
          escalado_para?: string | null
          etapa_atual?: number
          id?: string
          motivo_sem_alcada?: string | null
          organization_id?: string | null
          prazo_limite?: string | null
          rule_id?: string | null
          sem_alcada_registrado_por?: string | null
          solicitacao_id?: string | null
          status?: string
          tenant_id: string
          total_etapas?: number
          updated_at?: string
          valor: number
        }
        Update: {
          categoria_id?: string | null
          created_at?: string
          escalado_em?: string | null
          escalado_para?: string | null
          etapa_atual?: number
          id?: string
          motivo_sem_alcada?: string | null
          organization_id?: string | null
          prazo_limite?: string | null
          rule_id?: string | null
          sem_alcada_registrado_por?: string | null
          solicitacao_id?: string | null
          status?: string
          tenant_id?: string
          total_etapas?: number
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflows_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_workflows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_workflows_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "approval_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_workflows_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_workflows_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      auction_bids: {
        Row: {
          amount: number
          bid_time: string
          event_id: string
          fornecedor_id: string
          id: string
          invitation_id: string
          lot_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["bid_status"]
          tenant_id: string
          triggered_extension: boolean | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          bid_time?: string
          event_id: string
          fornecedor_id: string
          id?: string
          invitation_id: string
          lot_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["bid_status"]
          tenant_id: string
          triggered_extension?: boolean | null
        }
        Update: {
          amount?: number
          bid_time?: string
          event_id?: string
          fornecedor_id?: string
          id?: string
          invitation_id?: string
          lot_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["bid_status"]
          tenant_id?: string
          triggered_extension?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "auction_bids_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "auction_bids_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "sourcing_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "sourcing_event_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action_type: Database["public"]["Enums"]["audit_action_type"]
          created_at: string
          entity_description: string | null
          entity_id: string | null
          entity_type: Database["public"]["Enums"]["audit_entity_type"]
          hash_anterior: string
          id: string
          ip_address: string | null
          metadata: Json | null
          new_values: Json | null
          old_values: Json | null
          organization_id: string | null
          registro_hash: string
          sequencia: number
          tenant_id: string
          user_agent: string | null
          user_email: string | null
          user_id: string | null
          user_name: string | null
          audit_log_conteudo_canonico: string | null
        }
        ComputedFields: "audit_log_conteudo_canonico"
        Insert: {
          action_type: Database["public"]["Enums"]["audit_action_type"]
          created_at?: string
          entity_description?: string | null
          entity_id?: string | null
          entity_type: Database["public"]["Enums"]["audit_entity_type"]
          hash_anterior?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          organization_id?: string | null
          registro_hash?: string
          sequencia?: number
          tenant_id: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          action_type?: Database["public"]["Enums"]["audit_action_type"]
          created_at?: string
          entity_description?: string | null
          entity_id?: string | null
          entity_type?: Database["public"]["Enums"]["audit_entity_type"]
          hash_anterior?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          organization_id?: string | null
          registro_hash?: string
          sequencia?: number
          tenant_id?: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs_ancora: {
        Row: {
          atualizado_em: string
          id: boolean
          registro_hash: string
          sequencia: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          id?: boolean
          registro_hash: string
          sequencia: number
        }
        Update: {
          atualizado_em?: string
          id?: boolean
          registro_hash?: string
          sequencia?: number
        }
        Relationships: []
      }
      blocked_countries: {
        Row: {
          blocked_at: string
          blocked_by: string | null
          country_code: string
          country_name: string
          id: string
          is_active: boolean
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          blocked_by?: string | null
          country_code: string
          country_name: string
          id?: string
          is_active?: boolean
          reason?: string | null
        }
        Update: {
          blocked_at?: string
          blocked_by?: string | null
          country_code?: string
          country_name?: string
          id?: string
          is_active?: boolean
          reason?: string | null
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          attempts_count: number | null
          blocked_at: string
          blocked_by: string | null
          expires_at: string | null
          id: string
          ip_address: string
          permanent: boolean
          reason: string
        }
        ComputedFields: never
        Insert: {
          attempts_count?: number | null
          blocked_at?: string
          blocked_by?: string | null
          expires_at?: string | null
          id?: string
          ip_address: string
          permanent?: boolean
          reason: string
        }
        Update: {
          attempts_count?: number | null
          blocked_at?: string
          blocked_by?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string
          permanent?: boolean
          reason?: string
        }
        Relationships: []
      }
      budget_audit_logs: {
        Row: {
          action: string
          budget_id: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          budget_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          user_id?: string | null
        }
        Update: {
          action?: string
          budget_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budget_audit_logs_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "department_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_transactions: {
        Row: {
          amount: number
          competencia: string
          cost_center_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          reference_id: string | null
          reference_type: string | null
          tenant_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          competencia?: string
          cost_center_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          tenant_id: string
          type: string
        }
        Update: {
          amount?: number
          competencia?: string
          cost_center_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          tenant_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_transactions_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          ativo: boolean | null
          codigo_unspsc: string | null
          cor: string | null
          created_at: string
          descricao: string | null
          id: string
          nome: string
          organization_id: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          codigo_unspsc?: string | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean | null
          codigo_unspsc?: string | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_codigo_unspsc_fkey"
            columns: ["codigo_unspsc"]
            isOneToOne: false
            referencedRelation: "unspsc_codes"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "categorias_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categorias_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      category_strategies: {
        Row: {
          categoria_id: string | null
          created_at: string | null
          id: string
          kraljic_quadrant: string | null
          last_review_at: string | null
          organization_id: string | null
          preferred_contract_type: string | null
          risk_level: string | null
          spend_impact: string | null
          strategy_description: string | null
          tenant_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          created_at?: string | null
          id?: string
          kraljic_quadrant?: string | null
          last_review_at?: string | null
          organization_id?: string | null
          preferred_contract_type?: string | null
          risk_level?: string | null
          spend_impact?: string | null
          strategy_description?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          categoria_id?: string | null
          created_at?: string | null
          id?: string
          kraljic_quadrant?: string | null
          last_review_at?: string | null
          organization_id?: string | null
          preferred_contract_type?: string | null
          risk_level?: string | null
          spend_impact?: string | null
          strategy_description?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "category_strategies_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_strategies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_strategies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chave_mestra_alvo: {
        Row: {
          criado_em: string
          entidade: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          entidade: string
          tabela: string
        }
        Update: {
          criado_em?: string
          entidade?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "chave_mestra_alvo_entidade_fkey"
            columns: ["entidade"]
            isOneToOne: false
            referencedRelation: "chave_mestra_registro"
            referencedColumns: ["entidade"]
          },
        ]
      }
      chave_mestra_registro: {
        Row: {
          coluna: string
          comentario: string
          criado_em: string
          dono: string
          entidade: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          coluna: string
          comentario: string
          criado_em?: string
          dono: string
          entidade: string
          tipo: string
        }
        Update: {
          coluna?: string
          comentario?: string
          criado_em?: string
          dono?: string
          entidade?: string
          tipo?: string
        }
        Relationships: []
      }
      checkpoint_snapshots: {
        Row: {
          bgw_buffers_alloc: number
          bgw_buffers_clean: number
          bgw_maxwritten: number
          bgw_stats_reset: string | null
          buffers_written: number
          captured_at: string
          ckpt_stats_reset: string | null
          id: number
          num_requested: number
          num_timed: number
          sync_time_ms: number
          write_time_ms: number
        }
        ComputedFields: never
        Insert: {
          bgw_buffers_alloc: number
          bgw_buffers_clean: number
          bgw_maxwritten: number
          bgw_stats_reset?: string | null
          buffers_written: number
          captured_at?: string
          ckpt_stats_reset?: string | null
          id?: number
          num_requested: number
          num_timed: number
          sync_time_ms: number
          write_time_ms: number
        }
        Update: {
          bgw_buffers_alloc?: number
          bgw_buffers_clean?: number
          bgw_maxwritten?: number
          bgw_stats_reset?: string | null
          buffers_written?: number
          captured_at?: string
          ckpt_stats_reset?: string | null
          id?: number
          num_requested?: number
          num_timed?: number
          sync_time_ms?: number
          write_time_ms?: number
        }
        Relationships: []
      }
      comprovantes_fornecedor: {
        Row: {
          arquivo_baixado_em: string | null
          arquivo_bucket: string
          arquivo_bytes: number | null
          arquivo_caminho: string | null
          arquivo_erro: string | null
          arquivo_mime: string | null
          arquivo_sha256: string | null
          chave_idempotencia: string
          created_at: string
          data_pagamento: string
          enviado_em: string | null
          enviado_por: string | null
          envio_canal: string | null
          envio_status: string
          evento_id: string
          finance_conta_pagar_id: string
          finance_transferencia_id: string
          fornecedor_id: string
          id: string
          meio: string
          pagamento_id: string | null
          pago_em: string
          parcela: number
          pedido_id: string
          tenant_id: string
          total_parcelas: number
          updated_at: string
          valor: number
          valor_solicitado: number
        }
        ComputedFields: never
        Insert: {
          arquivo_baixado_em?: string | null
          arquivo_bucket?: string
          arquivo_bytes?: number | null
          arquivo_caminho?: string | null
          arquivo_erro?: string | null
          arquivo_mime?: string | null
          arquivo_sha256?: string | null
          chave_idempotencia: string
          created_at?: string
          data_pagamento: string
          enviado_em?: string | null
          enviado_por?: string | null
          envio_canal?: string | null
          envio_status?: string
          evento_id: string
          finance_conta_pagar_id: string
          finance_transferencia_id: string
          fornecedor_id: string
          id?: string
          meio: string
          pagamento_id?: string | null
          pago_em: string
          parcela: number
          pedido_id: string
          tenant_id: string
          total_parcelas: number
          updated_at?: string
          valor: number
          valor_solicitado: number
        }
        Update: {
          arquivo_baixado_em?: string | null
          arquivo_bucket?: string
          arquivo_bytes?: number | null
          arquivo_caminho?: string | null
          arquivo_erro?: string | null
          arquivo_mime?: string | null
          arquivo_sha256?: string | null
          chave_idempotencia?: string
          created_at?: string
          data_pagamento?: string
          enviado_em?: string | null
          enviado_por?: string | null
          envio_canal?: string | null
          envio_status?: string
          evento_id?: string
          finance_conta_pagar_id?: string
          finance_transferencia_id?: string
          fornecedor_id?: string
          id?: string
          meio?: string
          pagamento_id?: string | null
          pago_em?: string
          parcela?: number
          pedido_id?: string
          tenant_id?: string
          total_parcelas?: number
          updated_at?: string
          valor?: number
          valor_solicitado?: number
        }
        Relationships: [
          {
            foreignKeyName: "comprovantes_fornecedor_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: true
            referencedRelation: "evento_inbox"
            referencedColumns: ["evento_id"]
          },
          {
            foreignKeyName: "comprovantes_fornecedor_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comprovantes_fornecedor_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_notes: {
        Row: {
          author_id: string | null
          contact_id: string
          content: string
          created_at: string
          fornecedor_id: string | null
          id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          contact_id: string
          content: string
          created_at?: string
          fornecedor_id?: string | null
          id?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          contact_id?: string
          content?: string
          created_at?: string
          fornecedor_id?: string | null
          id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_notes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "contact_notes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_documents: {
        Row: {
          contract_id: string
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          tenant_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          contract_id?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          tenant_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_documents_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_history: {
        Row: {
          action_description: string | null
          action_type: string
          contract_id: string
          created_at: string
          id: string
          new_values: Json | null
          old_values: Json | null
          performed_by: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action_description?: string | null
          action_type: string
          contract_id: string
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          performed_by?: string | null
          tenant_id: string
        }
        Update: {
          action_description?: string | null
          action_type?: string
          contract_id?: string
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          performed_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_history_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_items: {
        Row: {
          contract_id: string
          created_at: string
          description: string | null
          id: string
          item_name: string
          quantity: number
          tenant_id: string
          total_price: number
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          description?: string | null
          id?: string
          item_name: string
          quantity?: number
          tenant_id: string
          total_price?: number
          unit: string
          unit_price?: number
        }
        Update: {
          contract_id?: string
          created_at?: string
          description?: string | null
          id?: string
          item_name?: string
          quantity?: number
          tenant_id?: string
          total_price?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "contract_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_penalties: {
        Row: {
          applied_to_payment: boolean | null
          contract_id: string
          created_at: string
          days_late: number | null
          description: string
          id: string
          pagamento_id: string | null
          pedido_id: string | null
          penalty_percent: number | null
          penalty_type: string
          penalty_value: number
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_to_payment?: boolean | null
          contract_id: string
          created_at?: string
          days_late?: number | null
          description: string
          id?: string
          pagamento_id?: string | null
          pedido_id?: string | null
          penalty_percent?: number | null
          penalty_type?: string
          penalty_value?: number
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          applied_to_payment?: boolean | null
          contract_id?: string
          created_at?: string
          days_late?: number | null
          description?: string
          id?: string
          pagamento_id?: string | null
          pedido_id?: string | null
          penalty_percent?: number | null
          penalty_type?: string
          penalty_value?: number
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_penalties_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_penalties_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_penalties_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_penalties_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          auto_block_below_score: boolean | null
          contract_number: string
          contract_type: string
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          end_date: string
          id: string
          min_quality_score: number | null
          min_supplier_score: number | null
          organization_id: string | null
          payment_terms: string | null
          penalty_cap_percent: number | null
          penalty_clauses: Json | null
          penalty_rate_per_day: number | null
          quality_penalty_percent: number | null
          renewal_notice_days: number | null
          renewal_type: string | null
          return_policy: string | null
          sla_delivery_days: number | null
          start_date: string
          status: string
          supplier_id: string
          supplier_name: string
          tenant_id: string
          title: string
          total_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          auto_block_below_score?: boolean | null
          contract_number: string
          contract_type?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          end_date: string
          id?: string
          min_quality_score?: number | null
          min_supplier_score?: number | null
          organization_id?: string | null
          payment_terms?: string | null
          penalty_cap_percent?: number | null
          penalty_clauses?: Json | null
          penalty_rate_per_day?: number | null
          quality_penalty_percent?: number | null
          renewal_notice_days?: number | null
          renewal_type?: string | null
          return_policy?: string | null
          sla_delivery_days?: number | null
          start_date: string
          status?: string
          supplier_id: string
          supplier_name: string
          tenant_id: string
          title: string
          total_value?: number
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          auto_block_below_score?: boolean | null
          contract_number?: string
          contract_type?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          end_date?: string
          id?: string
          min_quality_score?: number | null
          min_supplier_score?: number | null
          organization_id?: string | null
          payment_terms?: string | null
          penalty_cap_percent?: number | null
          penalty_clauses?: Json | null
          penalty_rate_per_day?: number | null
          quality_penalty_percent?: number | null
          renewal_notice_days?: number | null
          renewal_type?: string | null
          return_policy?: string | null
          sla_delivery_days?: number | null
          start_date?: string
          status?: string
          supplier_id?: string
          supplier_name?: string
          tenant_id?: string
          title?: string
          total_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_produzidos: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dono: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dono: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dono?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
      }
      cost_centers: {
        Row: {
          approval_threshold: number | null
          code: string | null
          committed_amount: number | null
          created_at: string
          department: string | null
          id: string
          is_active: boolean | null
          manager_id: string | null
          name: string
          parent_id: string | null
          tenant_id: string
          total_budget: number | null
          updated_at: string
          used_amount: number | null
        }
        ComputedFields: never
        Insert: {
          approval_threshold?: number | null
          code?: string | null
          committed_amount?: number | null
          created_at?: string
          department?: string | null
          id?: string
          is_active?: boolean | null
          manager_id?: string | null
          name: string
          parent_id?: string | null
          tenant_id: string
          total_budget?: number | null
          updated_at?: string
          used_amount?: number | null
        }
        Update: {
          approval_threshold?: number | null
          code?: string | null
          committed_amount?: number | null
          created_at?: string
          department?: string | null
          id?: string
          is_active?: boolean | null
          manager_id?: string | null
          name?: string
          parent_id?: string | null
          tenant_id?: string
          total_budget?: number | null
          updated_at?: string
          used_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_centers_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_centers_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_centers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cotacoes: {
        Row: {
          anexos: Json | null
          avaliador_id: string | null
          condicao_pagamento: string | null
          created_at: string
          currency: string
          data_avaliacao: string | null
          desconto_percentual: number | null
          descricao_item: string | null
          follow_up_status: string | null
          fornecedor_id: string | null
          id: string
          justificativa_selecao: string | null
          last_follow_up_at: string | null
          moeda: string | null
          numero: string
          observacoes: string | null
          organization_id: string | null
          prazo_entrega: number
          quantidade: number
          score_prazo: number | null
          score_preco: number | null
          score_qualidade: number | null
          score_total: number | null
          selecionada: boolean | null
          solicitacao_id: string | null
          status: string
          taxa_conversao: number | null
          tecnica_gravacao: string | null
          tenant_id: string
          tipo: string
          updated_at: string
          validade_proposta: string | null
          valor_frete: number | null
          valor_total: number
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          anexos?: Json | null
          avaliador_id?: string | null
          condicao_pagamento?: string | null
          created_at?: string
          currency?: string
          data_avaliacao?: string | null
          desconto_percentual?: number | null
          descricao_item?: string | null
          follow_up_status?: string | null
          fornecedor_id?: string | null
          id?: string
          justificativa_selecao?: string | null
          last_follow_up_at?: string | null
          moeda?: string | null
          numero: string
          observacoes?: string | null
          organization_id?: string | null
          prazo_entrega?: number
          quantidade?: number
          score_prazo?: number | null
          score_preco?: number | null
          score_qualidade?: number | null
          score_total?: number | null
          selecionada?: boolean | null
          solicitacao_id?: string | null
          status?: string
          taxa_conversao?: number | null
          tecnica_gravacao?: string | null
          tenant_id: string
          tipo?: string
          updated_at?: string
          validade_proposta?: string | null
          valor_frete?: number | null
          valor_total: number
          valor_unitario: number
        }
        Update: {
          anexos?: Json | null
          avaliador_id?: string | null
          condicao_pagamento?: string | null
          created_at?: string
          currency?: string
          data_avaliacao?: string | null
          desconto_percentual?: number | null
          descricao_item?: string | null
          follow_up_status?: string | null
          fornecedor_id?: string | null
          id?: string
          justificativa_selecao?: string | null
          last_follow_up_at?: string | null
          moeda?: string | null
          numero?: string
          observacoes?: string | null
          organization_id?: string | null
          prazo_entrega?: number
          quantidade?: number
          score_prazo?: number | null
          score_preco?: number | null
          score_qualidade?: number | null
          score_total?: number | null
          selecionada?: boolean | null
          solicitacao_id?: string | null
          status?: string
          taxa_conversao?: number | null
          tecnica_gravacao?: string | null
          tenant_id?: string
          tipo?: string
          updated_at?: string
          validade_proposta?: string | null
          valor_frete?: number | null
          valor_total?: number
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotacoes_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cotacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "cotacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      creditos_fornecedor: {
        Row: {
          created_at: string
          created_by: string | null
          data_emissao: string
          data_validade: string | null
          descricao: string | null
          devolucao_id: string | null
          fornecedor_id: string
          id: string
          saldo: number
          status: string
          tenant_id: string
          tipo: string
          updated_at: string
          utilizado_em_pagamento_id: string | null
          valor: number
          valor_utilizado: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data_emissao?: string
          data_validade?: string | null
          descricao?: string | null
          devolucao_id?: string | null
          fornecedor_id: string
          id?: string
          saldo?: number
          status?: string
          tenant_id: string
          tipo?: string
          updated_at?: string
          utilizado_em_pagamento_id?: string | null
          valor?: number
          valor_utilizado?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_emissao?: string
          data_validade?: string | null
          descricao?: string | null
          devolucao_id?: string | null
          fornecedor_id?: string
          id?: string
          saldo?: number
          status?: string
          tenant_id?: string
          tipo?: string
          updated_at?: string
          utilizado_em_pagamento_id?: string | null
          valor?: number
          valor_utilizado?: number
        }
        Relationships: [
          {
            foreignKeyName: "creditos_fornecedor_devolucao_id_fkey"
            columns: ["devolucao_id"]
            isOneToOne: false
            referencedRelation: "devolucoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "creditos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_fornecedor_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_fornecedor_utilizado_em_pagamento_id_fkey"
            columns: ["utilizado_em_pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      cron_heartbeats: {
        Row: {
          error_count: number
          job_name: string
          last_error: string | null
          last_run_at: string
          last_status: string
          run_count: number
          success_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          error_count?: number
          job_name: string
          last_error?: string | null
          last_run_at?: string
          last_status?: string
          run_count?: number
          success_count?: number
          updated_at?: string
        }
        Update: {
          error_count?: number
          job_name?: string
          last_error?: string | null
          last_run_at?: string
          last_status?: string
          run_count?: number
          success_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      cron_watchdog_seen: {
        Row: {
          first_seen: string
          jobid: number
          jobname: string
        }
        ComputedFields: never
        Insert: {
          first_seen?: string
          jobid: number
          jobname: string
        }
        Update: {
          first_seen?: string
          jobid?: number
          jobname?: string
        }
        Relationships: []
      }
      currencies: {
        Row: {
          code: string
          created_at: string
          decimal_places: number
          is_active: boolean
          name: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          decimal_places?: number
          is_active?: boolean
          name: string
          symbol: string
        }
        Update: {
          code?: string
          created_at?: string
          decimal_places?: number
          is_active?: boolean
          name?: string
          symbol?: string
        }
        Relationships: []
      }
      dashboard_filter_favorites: {
        Row: {
          category_filter: string | null
          created_at: string
          id: string
          is_default: boolean | null
          name: string
          organization_id: string | null
          period_filter: string | null
          show_comparison: boolean | null
          supplier_filter: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_filter?: string | null
          created_at?: string
          id?: string
          is_default?: boolean | null
          name: string
          organization_id?: string | null
          period_filter?: string | null
          show_comparison?: boolean | null
          supplier_filter?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category_filter?: string | null
          created_at?: string
          id?: string
          is_default?: boolean | null
          name?: string
          organization_id?: string | null
          period_filter?: string | null
          show_comparison?: boolean | null
          supplier_filter?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_filter_favorites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_layouts: {
        Row: {
          created_at: string
          dashboard_id: string
          id: string
          layout: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dashboard_id: string
          id?: string
          layout: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dashboard_id?: string
          id?: string
          layout?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      deadlock_snapshots: {
        Row: {
          captured_at: string
          conflicts: number
          datname: string
          deadlocks: number
          id: number
          stats_reset: string | null
          temp_files: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          conflicts: number
          datname: string
          deadlocks: number
          id?: number
          stats_reset?: string | null
          temp_files: number
        }
        Update: {
          captured_at?: string
          conflicts?: number
          datname?: string
          deadlocks?: number
          id?: number
          stats_reset?: string | null
          temp_files?: number
        }
        Relationships: []
      }
      department_budgets: {
        Row: {
          ano: number
          centro_custo: string
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          departamento: string
          id: string
          mes: number | null
          organization_id: string | null
          tenant_id: string
          updated_at: string
          valor_comprometido: number
          valor_total: number
          valor_utilizado: number
        }
        ComputedFields: never
        Insert: {
          ano?: number
          centro_custo: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          departamento: string
          id?: string
          mes?: number | null
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
          valor_comprometido?: number
          valor_total?: number
          valor_utilizado?: number
        }
        Update: {
          ano?: number
          centro_custo?: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          departamento?: string
          id?: string
          mes?: number | null
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
          valor_comprometido?: number
          valor_total?: number
          valor_utilizado?: number
        }
        Relationships: [
          {
            foreignKeyName: "department_budgets_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_budgets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_budgets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dependency_health: {
        Row: {
          id: boolean
          payload: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          payload: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          payload?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      dependency_health_history: {
        Row: {
          barrel_imports: number
          created_at: string
          created_by: string | null
          drift_count: number
          generated_at: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          barrel_imports?: number
          created_at?: string
          created_by?: string | null
          drift_count?: number
          generated_at?: string
          id?: string
          payload: NonNullable<Json>
        }
        Update: {
          barrel_imports?: number
          created_at?: string
          created_by?: string | null
          drift_count?: number
          generated_at?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      devolucao_itens: {
        Row: {
          created_at: string
          descricao: string
          devolucao_id: string
          estado_item: string | null
          fotos: Json | null
          id: string
          motivo: string
          pedido_item_id: string | null
          produto_id: string | null
          quantidade: number
          quantidade_aceita: number | null
          tenant_id: string
          valor_total: number
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao: string
          devolucao_id: string
          estado_item?: string | null
          fotos?: Json | null
          id?: string
          motivo?: string
          pedido_item_id?: string | null
          produto_id?: string | null
          quantidade?: number
          quantidade_aceita?: number | null
          tenant_id: string
          valor_total?: number
          valor_unitario?: number
        }
        Update: {
          created_at?: string
          descricao?: string
          devolucao_id?: string
          estado_item?: string | null
          fotos?: Json | null
          id?: string
          motivo?: string
          pedido_item_id?: string | null
          produto_id?: string | null
          quantidade?: number
          quantidade_aceita?: number | null
          tenant_id?: string
          valor_total?: number
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "devolucao_itens_devolucao_id_fkey"
            columns: ["devolucao_id"]
            isOneToOne: false
            referencedRelation: "devolucoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucao_itens_pedido_item_id_fkey"
            columns: ["pedido_item_id"]
            isOneToOne: false
            referencedRelation: "pedido_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucao_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucao_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucao_itens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      devolucoes: {
        Row: {
          aprovador_id: string | null
          codigo_rastreamento: string | null
          created_at: string
          data_aprovacao: string | null
          data_envio: string | null
          data_recebimento_fornecedor: string | null
          data_solicitacao: string
          fornecedor_id: string | null
          id: string
          localizacao_estoque: string | null
          motivo: string
          motivo_detalhe: string | null
          nf_devolucao: string | null
          numero: string
          observacoes: string | null
          pedido_id: string | null
          resolucao: string | null
          solicitante_id: string | null
          status: string
          tenant_id: string
          tipo: string
          transportadora: string | null
          updated_at: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          aprovador_id?: string | null
          codigo_rastreamento?: string | null
          created_at?: string
          data_aprovacao?: string | null
          data_envio?: string | null
          data_recebimento_fornecedor?: string | null
          data_solicitacao?: string
          fornecedor_id?: string | null
          id?: string
          localizacao_estoque?: string | null
          motivo?: string
          motivo_detalhe?: string | null
          nf_devolucao?: string | null
          numero: string
          observacoes?: string | null
          pedido_id?: string | null
          resolucao?: string | null
          solicitante_id?: string | null
          status?: string
          tenant_id: string
          tipo?: string
          transportadora?: string | null
          updated_at?: string
          valor_total?: number
        }
        Update: {
          aprovador_id?: string | null
          codigo_rastreamento?: string | null
          created_at?: string
          data_aprovacao?: string | null
          data_envio?: string | null
          data_recebimento_fornecedor?: string | null
          data_solicitacao?: string
          fornecedor_id?: string | null
          id?: string
          localizacao_estoque?: string | null
          motivo?: string
          motivo_detalhe?: string | null
          nf_devolucao?: string | null
          numero?: string
          observacoes?: string | null
          pedido_id?: string | null
          resolucao?: string | null
          solicitante_id?: string | null
          status?: string
          tenant_id?: string
          tipo?: string
          transportadora?: string | null
          updated_at?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "devolucoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "devolucoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_function_calls: {
        Row: {
          checked_at: string | null
          fired_at: string
          function_name: string
          outcome: string | null
          request_id: number
          status_code: number | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          fired_at?: string
          function_name: string
          outcome?: string | null
          request_id: number
          status_code?: number | null
        }
        Update: {
          checked_at?: string | null
          fired_at?: string
          function_name?: string
          outcome?: string | null
          request_id?: number
          status_code?: number | null
        }
        Relationships: []
      }
      erp_connections: {
        Row: {
          auth_type: string
          base_url: string
          created_at: string
          credentials_encrypted: string
          erp_type: string
          id: string
          is_active: boolean
          last_sync_at: string | null
          settings: Json | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_type: string
          base_url: string
          created_at?: string
          credentials_encrypted: string
          erp_type: string
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          settings?: Json | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          auth_type?: string
          base_url?: string
          created_at?: string
          credentials_encrypted?: string
          erp_type?: string
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          settings?: Json | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_connections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_sync_log: {
        Row: {
          connection_id: string
          created_at: string
          direction: string
          duration_ms: number | null
          entity: string
          error_message: string | null
          external_id: string | null
          id: string
          record_id: string | null
          request_payload: Json | null
          response_payload: Json | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          direction: string
          duration_ms?: number | null
          entity: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          record_id?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          status: string
          tenant_id: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          direction?: string
          duration_ms?: number | null
          entity?: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          record_id?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_sync_log_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "erp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sync_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque: {
        Row: {
          created_at: string | null
          estoque_maximo: number | null
          estoque_minimo: number | null
          id: string
          localizacao: string
          organization_id: string
          pim_product_id: string | null
          ponto_pedido: number | null
          produto_id: string
          quantidade_atual: number
          ultimo_inventario: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          estoque_maximo?: number | null
          estoque_minimo?: number | null
          id?: string
          localizacao?: string
          organization_id: string
          pim_product_id?: string | null
          ponto_pedido?: number | null
          produto_id: string
          quantidade_atual?: number
          ultimo_inventario?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          estoque_maximo?: number | null
          estoque_minimo?: number | null
          id?: string
          localizacao?: string
          organization_id?: string
          pim_product_id?: string | null
          ponto_pedido?: number | null
          produto_id?: string
          quantidade_atual?: number
          ultimo_inventario?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_movimentacoes: {
        Row: {
          created_at: string | null
          data_movimentacao: string | null
          estoque_id: string
          id: string
          motivo: string | null
          organization_id: string
          quantidade: number
          referencia_id: string | null
          referencia_tipo: string | null
          tipo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_movimentacao?: string | null
          estoque_id: string
          id?: string
          motivo?: string | null
          organization_id: string
          quantidade: number
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo: string
          usuario_id?: string | null
        }
        Update: {
          created_at?: string | null
          data_movimentacao?: string | null
          estoque_id?: string
          id?: string
          motivo?: string | null
          organization_id?: string
          quantidade?: number
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentacoes_estoque_id_fkey"
            columns: ["estoque_id"]
            isOneToOne: false
            referencedRelation: "estoque"
            referencedColumns: ["id"]
          },
        ]
      }
      evento_destinos: {
        Row: {
          ativo: boolean
          criado_em: string
          max_tentativas: number
          nome: string
          nome_chave: string
          segredo_env: string
          tipos: string[]
          url: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome: string
          nome_chave?: string
          segredo_env: string
          tipos?: string[]
          url: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome?: string
          nome_chave?: string
          segredo_env?: string
          tipos?: string[]
          url?: string
        }
        Relationships: []
      }
      evento_inbox: {
        Row: {
          dados: NonNullable<Json>
          evento_id: string
          ids: NonNullable<Json>
          motivo: string | null
          ocorrido_em: string | null
          origem: string | null
          processado_em: string | null
          recebido_em: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          dados?: NonNullable<Json>
          evento_id: string
          ids?: NonNullable<Json>
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo: string
        }
        Update: {
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo?: string
        }
        Relationships: []
      }
      evento_inbox_erros: {
        Row: {
          erro: string
          evento_id: string
          primeiro_em: string
          resolvido_em: string | null
          tentativas: number
          tipo: string
          ultimo_em: string
        }
        ComputedFields: never
        Insert: {
          erro: string
          evento_id: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo: string
          ultimo_em?: string
        }
        Update: {
          erro?: string
          evento_id?: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo?: string
          ultimo_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "evento_inbox_erros_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: true
            referencedRelation: "evento_inbox"
            referencedColumns: ["evento_id"]
          },
        ]
      }
      evento_publicacao_falha: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dados: Json | null
          evento_id: string | null
          id: number
          ids: Json | null
          motivo: string
          origem: string | null
          republicado_em: string | null
          tipo: string
          versao: number | null
        }
        ComputedFields: never
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo: string
          origem?: string | null
          republicado_em?: string | null
          tipo: string
          versao?: number | null
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo?: string
          origem?: string | null
          republicado_em?: string | null
          tipo?: string
          versao?: number | null
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          base_currency: string
          created_at: string
          id: string
          quote_currency: string
          rate: number
          rate_date: string
          source: string
        }
        ComputedFields: never
        Insert: {
          base_currency: string
          created_at?: string
          id?: string
          quote_currency: string
          rate: number
          rate_date: string
          source?: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          id?: string
          quote_currency?: string
          rate?: number
          rate_date?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rates_base_currency_fkey"
            columns: ["base_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "exchange_rates_quote_currency_fkey"
            columns: ["quote_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      financial_audit_logs: {
        Row: {
          action: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      fiscal_documents: {
        Row: {
          chave_acesso: string | null
          created_at: string
          data_emissao: string | null
          file_path: string | null
          fornecedor_id: string | null
          id: string
          numero_nf: string
          organization_id: string | null
          pdf_url: string | null
          pedido_id: string | null
          processing_id: string | null
          reconciliation_notes: string | null
          reconciliation_status: string | null
          sefaz_protocol: string | null
          sefaz_status: string | null
          serie: string | null
          source_type: string | null
          status: string
          tenant_id: string
          updated_at: string
          uploaded_by: string | null
          valor_desconto: number | null
          valor_frete: number | null
          valor_impostos: number | null
          valor_produtos: number | null
          valor_total: number
          xml_content: string | null
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          chave_acesso?: string | null
          created_at?: string
          data_emissao?: string | null
          file_path?: string | null
          fornecedor_id?: string | null
          id?: string
          numero_nf: string
          organization_id?: string | null
          pdf_url?: string | null
          pedido_id?: string | null
          processing_id?: string | null
          reconciliation_notes?: string | null
          reconciliation_status?: string | null
          sefaz_protocol?: string | null
          sefaz_status?: string | null
          serie?: string | null
          source_type?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          uploaded_by?: string | null
          valor_desconto?: number | null
          valor_frete?: number | null
          valor_impostos?: number | null
          valor_produtos?: number | null
          valor_total?: number
          xml_content?: string | null
          xml_url?: string | null
        }
        Update: {
          chave_acesso?: string | null
          created_at?: string
          data_emissao?: string | null
          file_path?: string | null
          fornecedor_id?: string | null
          id?: string
          numero_nf?: string
          organization_id?: string | null
          pdf_url?: string | null
          pedido_id?: string | null
          processing_id?: string | null
          reconciliation_notes?: string | null
          reconciliation_status?: string | null
          sefaz_protocol?: string | null
          sefaz_status?: string | null
          serie?: string | null
          source_type?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          uploaded_by?: string | null
          valor_desconto?: number | null
          valor_frete?: number | null
          valor_impostos?: number | null
          valor_produtos?: number | null
          valor_total?: number
          xml_content?: string | null
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "fiscal_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_events: {
        Row: {
          action: string
          created_at: string
          document_id: string | null
          error_message: string | null
          external_id: string | null
          id: string
          pdf_url: string | null
          processed_at: string | null
          protocol: string | null
          request_payload: Json | null
          response_payload: Json | null
          status: string
          tenant_id: string
          type: string
          updated_at: string
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          document_id?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          pdf_url?: string | null
          processed_at?: string | null
          protocol?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          status: string
          tenant_id: string
          type: string
          updated_at?: string
          xml_url?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          document_id?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          pdf_url?: string | null
          processed_at?: string | null
          protocol?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          status?: string
          tenant_id?: string
          type?: string
          updated_at?: string
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fk_tenant_zero_movidas: {
        Row: {
          id: string
          migration: string
          movido_em: string
          tabela: string
          tenant_destino: string
        }
        ComputedFields: never
        Insert: {
          id: string
          migration?: string
          movido_em?: string
          tabela: string
          tenant_destino: string
        }
        Update: {
          id?: string
          migration?: string
          movido_em?: string
          tabela?: string
          tenant_destino?: string
        }
        Relationships: []
      }
      fornecedor_categorias: {
        Row: {
          categoria_id: string
          created_at: string | null
          fornecedor_id: string
          id: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          categoria_id: string
          created_at?: string | null
          fornecedor_id: string
          id?: string
          tenant_id?: string | null
        }
        Update: {
          categoria_id?: string
          created_at?: string | null
          fornecedor_id?: string
          id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_categorias_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_categorias_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_categorias_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "fornecedor_categorias_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedor_homologacao: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          desfecho: string
          fornecedor_id: string
          id: string
          observacao: string | null
          provisorio_expira_em: string | null
          provisorio_limite: number | null
          singu_fornecedor_id: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          desfecho: string
          fornecedor_id: string
          id?: string
          observacao?: string | null
          provisorio_expira_em?: string | null
          provisorio_limite?: number | null
          singu_fornecedor_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          desfecho?: string
          fornecedor_id?: string
          id?: string
          observacao?: string | null
          provisorio_expira_em?: string | null
          provisorio_limite?: number | null
          singu_fornecedor_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_homologacao_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedor_homologacao_checklist: {
        Row: {
          conferido_em: string | null
          conferido_por: string | null
          created_at: string
          evidencia: string | null
          fornecedor_id: string
          id: string
          item: string
          observacao: string | null
          processos: Json | null
          resultado: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          evidencia?: string | null
          fornecedor_id: string
          id?: string
          item: string
          observacao?: string | null
          processos?: Json | null
          resultado?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          evidencia?: string | null
          fornecedor_id?: string
          id?: string
          item?: string
          observacao?: string | null
          processos?: Json | null
          resultado?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_homologacao_checklist_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_checklist_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_checklist_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_homologacao_checklist_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedor_usuarios: {
        Row: {
          aceito_em: string | null
          ativo: boolean
          convidado_por: string | null
          convite_expira_em: string | null
          convite_hash: string | null
          created_at: string
          email: string
          fornecedor_id: string
          id: string
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          ativo?: boolean
          convidado_por?: string | null
          convite_expira_em?: string | null
          convite_hash?: string | null
          created_at?: string
          email: string
          fornecedor_id: string
          id?: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          aceito_em?: string | null
          ativo?: boolean
          convidado_por?: string | null
          convite_expira_em?: string | null
          convite_hash?: string | null
          created_at?: string
          email?: string
          fornecedor_id?: string
          id?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_usuarios_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_usuarios_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "fornecedor_usuarios_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_usuarios_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedores: {
        Row: {
          api_endpoint: string | null
          avaliacao: number | null
          cep: string | null
          cidade: string | null
          cnpj: string | null
          codigo: string
          condicoes_pagamento: string | null
          created_at: string
          created_by: string | null
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          integrado_api: boolean | null
          limite_credito: number | null
          marco_inicial: string | null
          nome_fantasia: string | null
          observacoes: string | null
          organization_id: string | null
          origem: string
          prazo_em_dias_uteis: boolean | null
          prazo_medio_entrega: number | null
          prazo_reclamacao_dias: number | null
          razao_social: string
          saldo_comprometido: number | null
          segmento: string | null
          singu_company_id: string | null
          singu_fornecedor_id: string | null
          singu_sincronizado_em: string | null
          status: string
          telefone: string | null
          tenant_id: string
          tipo: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          api_endpoint?: string | null
          avaliacao?: number | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo: string
          condicoes_pagamento?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          integrado_api?: boolean | null
          limite_credito?: number | null
          marco_inicial?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          organization_id?: string | null
          origem?: string
          prazo_em_dias_uteis?: boolean | null
          prazo_medio_entrega?: number | null
          prazo_reclamacao_dias?: number | null
          razao_social: string
          saldo_comprometido?: number | null
          segmento?: string | null
          singu_company_id?: string | null
          singu_fornecedor_id?: string | null
          singu_sincronizado_em?: string | null
          status?: string
          telefone?: string | null
          tenant_id: string
          tipo?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          api_endpoint?: string | null
          avaliacao?: number | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo?: string
          condicoes_pagamento?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          integrado_api?: boolean | null
          limite_credito?: number | null
          marco_inicial?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          organization_id?: string | null
          origem?: string
          prazo_em_dias_uteis?: boolean | null
          prazo_medio_entrega?: number | null
          prazo_reclamacao_dias?: number | null
          razao_social?: string
          saldo_comprometido?: number | null
          segmento?: string | null
          singu_company_id?: string | null
          singu_fornecedor_id?: string | null
          singu_sincronizado_em?: string | null
          status?: string
          telefone?: string | null
          tenant_id?: string
          tipo?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      geo_access_logs: {
        Row: {
          blocked: boolean
          country_code: string | null
          country_name: string | null
          created_at: string
          endpoint: string | null
          id: string
          ip_address: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          endpoint?: string | null
          id?: string
          ip_address: string
          user_agent?: string | null
        }
        Update: {
          blocked?: boolean
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          endpoint?: string | null
          id?: string
          ip_address?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      geo_settings: {
        Row: {
          geo_restriction_enabled: boolean
          id: string
          restriction_mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          geo_restriction_enabled?: boolean
          id?: string
          restriction_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          geo_restriction_enabled?: boolean
          id?: string
          restriction_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      health_scan_runs: {
        Row: {
          details: Json | null
          duration_ms: number | null
          failed_count: number
          findings: number | null
          findings_count: number | null
          finished_at: string | null
          id: string
          ok_count: number
          results: NonNullable<Json>
          scan_name: string | null
          scanner_name: string | null
          started_at: string
          status: string | null
          total_scanners: number
        }
        ComputedFields: never
        Insert: {
          details?: Json | null
          duration_ms?: number | null
          failed_count?: number
          findings?: number | null
          findings_count?: number | null
          finished_at?: string | null
          id?: string
          ok_count?: number
          results?: NonNullable<Json>
          scan_name?: string | null
          scanner_name?: string | null
          started_at?: string
          status?: string | null
          total_scanners?: number
        }
        Update: {
          details?: Json | null
          duration_ms?: number | null
          failed_count?: number
          findings?: number | null
          findings_count?: number | null
          finished_at?: string | null
          id?: string
          ok_count?: number
          results?: NonNullable<Json>
          scan_name?: string | null
          scanner_name?: string | null
          started_at?: string
          status?: string | null
          total_scanners?: number
        }
        Relationships: []
      }
      integration_outbox: {
        Row: {
          created_at: string
          created_by: string | null
          delivered_at: string | null
          endpoint: string
          headers: Json | null
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          retries: number
          status: string
          target: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          endpoint: string
          headers?: Json | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload: NonNullable<Json>
          retries?: number
          status?: string
          target: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          endpoint?: string
          headers?: Json | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          retries?: number
          status?: string
          target?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ip_whitelist: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          ip_address: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          ip_address: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          ip_address?: string
        }
        Relationships: []
      }
      licitacao_lances: {
        Row: {
          created_at: string | null
          fornecedor_id: string | null
          id: string
          licitacao_id: string | null
          tenant_id: string
          valor_lance: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fornecedor_id?: string | null
          id?: string
          licitacao_id?: string | null
          tenant_id: string
          valor_lance: number
        }
        Update: {
          created_at?: string | null
          fornecedor_id?: string | null
          id?: string
          licitacao_id?: string | null
          tenant_id?: string
          valor_lance?: number
        }
        Relationships: [
          {
            foreignKeyName: "licitacao_lances_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_lances_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "licitacao_lances_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_lances_licitacao_id_fkey"
            columns: ["licitacao_id"]
            isOneToOne: false
            referencedRelation: "licitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_lances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      licitacao_propostas: {
        Row: {
          created_at: string
          data_submissao: string | null
          desclassificada: boolean | null
          desconto_percentual: number | null
          documentos: Json | null
          fornecedor_id: string
          id: string
          licitacao_id: string
          motivo_desclassificacao: string | null
          observacoes: string | null
          prazo_entrega: number | null
          score_preco: number | null
          score_tecnico: number | null
          score_total: number | null
          status: string
          tenant_id: string
          updated_at: string
          valor_proposta: number
          vencedora: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_submissao?: string | null
          desclassificada?: boolean | null
          desconto_percentual?: number | null
          documentos?: Json | null
          fornecedor_id: string
          id?: string
          licitacao_id: string
          motivo_desclassificacao?: string | null
          observacoes?: string | null
          prazo_entrega?: number | null
          score_preco?: number | null
          score_tecnico?: number | null
          score_total?: number | null
          status?: string
          tenant_id: string
          updated_at?: string
          valor_proposta?: number
          vencedora?: boolean | null
        }
        Update: {
          created_at?: string
          data_submissao?: string | null
          desclassificada?: boolean | null
          desconto_percentual?: number | null
          documentos?: Json | null
          fornecedor_id?: string
          id?: string
          licitacao_id?: string
          motivo_desclassificacao?: string | null
          observacoes?: string | null
          prazo_entrega?: number | null
          score_preco?: number | null
          score_tecnico?: number | null
          score_total?: number | null
          status?: string
          tenant_id?: string
          updated_at?: string
          valor_proposta?: number
          vencedora?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "licitacao_propostas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_propostas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "licitacao_propostas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_propostas_licitacao_id_fkey"
            columns: ["licitacao_id"]
            isOneToOne: false
            referencedRelation: "licitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacao_propostas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      licitacoes: {
        Row: {
          created_at: string
          created_by: string | null
          criterios_avaliacao: Json | null
          current_best_bid: number | null
          data_abertura: string | null
          data_encerramento: string | null
          data_publicacao: string | null
          descricao: string | null
          documentos_exigidos: Json | null
          edital_url: string | null
          fornecedor_vencedor_id: string | null
          id: string
          is_live: boolean | null
          lance_minimo_decremento: number | null
          modalidade: string
          numero: string
          objeto: string | null
          observacoes: string | null
          organization_id: string | null
          responsavel_id: string | null
          status: string
          tenant_id: string
          tipo: string
          titulo: string
          updated_at: string
          valor_estimado: number | null
          valor_vencedor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          criterios_avaliacao?: Json | null
          current_best_bid?: number | null
          data_abertura?: string | null
          data_encerramento?: string | null
          data_publicacao?: string | null
          descricao?: string | null
          documentos_exigidos?: Json | null
          edital_url?: string | null
          fornecedor_vencedor_id?: string | null
          id?: string
          is_live?: boolean | null
          lance_minimo_decremento?: number | null
          modalidade?: string
          numero: string
          objeto?: string | null
          observacoes?: string | null
          organization_id?: string | null
          responsavel_id?: string | null
          status?: string
          tenant_id: string
          tipo?: string
          titulo: string
          updated_at?: string
          valor_estimado?: number | null
          valor_vencedor?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          criterios_avaliacao?: Json | null
          current_best_bid?: number | null
          data_abertura?: string | null
          data_encerramento?: string | null
          data_publicacao?: string | null
          descricao?: string | null
          documentos_exigidos?: Json | null
          edital_url?: string | null
          fornecedor_vencedor_id?: string | null
          id?: string
          is_live?: boolean | null
          lance_minimo_decremento?: number | null
          modalidade?: string
          numero?: string
          objeto?: string | null
          observacoes?: string | null
          organization_id?: string | null
          responsavel_id?: string | null
          status?: string
          tenant_id?: string
          tipo?: string
          titulo?: string
          updated_at?: string
          valor_estimado?: number | null
          valor_vencedor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "licitacoes_fornecedor_vencedor_id_fkey"
            columns: ["fornecedor_vencedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacoes_fornecedor_vencedor_id_fkey"
            columns: ["fornecedor_vencedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "licitacoes_fornecedor_vencedor_id_fkey"
            columns: ["fornecedor_vencedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licitacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          created_at: string
          email: string
          failure_reason: string | null
          id: string
          ip_address: string | null
          success: boolean
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          success?: boolean
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          success?: boolean
          user_agent?: string | null
        }
        Relationships: []
      }
      mfa_settings: {
        Row: {
          backup_codes: string[] | null
          created_at: string
          id: string
          last_verified_at: string | null
          mfa_enabled: boolean
          mfa_method: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          last_verified_at?: string | null
          mfa_enabled?: boolean
          mfa_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          last_verified_at?: string | null
          mfa_enabled?: boolean
          mfa_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      negotiation_analyses: {
        Row: {
          analise_texto: string | null
          cotacao_id: string | null
          created_at: string
          created_by: string | null
          economia_estimada: number | null
          id: string
          modelo_ia: string | null
          score_negociacao: number | null
          solicitacao_id: string | null
          sugestoes: Json | null
        }
        ComputedFields: never
        Insert: {
          analise_texto?: string | null
          cotacao_id?: string | null
          created_at?: string
          created_by?: string | null
          economia_estimada?: number | null
          id?: string
          modelo_ia?: string | null
          score_negociacao?: number | null
          solicitacao_id?: string | null
          sugestoes?: Json | null
        }
        Update: {
          analise_texto?: string | null
          cotacao_id?: string | null
          created_at?: string
          created_by?: string | null
          economia_estimada?: number | null
          id?: string
          modelo_ia?: string | null
          score_negociacao?: number | null
          solicitacao_id?: string | null
          sugestoes?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "negotiation_analyses_cotacao_id_fkey"
            columns: ["cotacao_id"]
            isOneToOne: false
            referencedRelation: "cotacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negotiation_analyses_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          email_notifications: boolean | null
          id: string
          order_updates: boolean | null
          payment_alerts: boolean | null
          price_alerts: boolean | null
          push_notifications: boolean | null
          sla_critical: boolean | null
          sla_warnings: boolean | null
          sound_enabled: boolean | null
          supplier_alerts: boolean | null
          supplier_sla_config: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_notifications?: boolean | null
          id?: string
          order_updates?: boolean | null
          payment_alerts?: boolean | null
          price_alerts?: boolean | null
          push_notifications?: boolean | null
          sla_critical?: boolean | null
          sla_warnings?: boolean | null
          sound_enabled?: boolean | null
          supplier_alerts?: boolean | null
          supplier_sla_config?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_notifications?: boolean | null
          id?: string
          order_updates?: boolean | null
          payment_alerts?: boolean | null
          price_alerts?: boolean | null
          push_notifications?: boolean | null
          sla_critical?: boolean | null
          sla_warnings?: boolean | null
          sound_enabled?: boolean | null
          supplier_alerts?: boolean | null
          supplier_sla_config?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_label: string | null
          action_url: string | null
          created_at: string
          data: Json | null
          id: string
          message: string
          priority: string
          read: boolean | null
          sent_email: boolean | null
          sent_push: boolean | null
          tenant_id: string
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          message: string
          priority?: string
          read?: boolean | null
          sent_email?: boolean | null
          sent_push?: boolean | null
          tenant_id: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          message?: string
          priority?: string
          read?: boolean | null
          sent_email?: boolean | null
          sent_push?: boolean | null
          tenant_id?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_contracts: {
        Row: {
          contract_id: string
          created_at: string
          id: string
          order_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          id?: string
          order_id: string
          tenant_id: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          id?: string
          order_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_contracts_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_contracts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          cnpj_matriz: string | null
          created_at: string | null
          id: string
          logo_url: string | null
          name: string
          razao_social: string | null
          settings: Json | null
          slug: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cnpj_matriz?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name: string
          razao_social?: string | null
          settings?: Json | null
          slug: string
          updated_at?: string | null
        }
        Update: {
          cnpj_matriz?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          razao_social?: string | null
          settings?: Json | null
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      outbox: {
        Row: {
          chave_unica: string
          dados: NonNullable<Json>
          evento_id: string
          ids: NonNullable<Json>
          ocorrido_em: string
          origem: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          chave_unica: string
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          ocorrido_em?: string
          origem: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_unica?: string
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          ocorrido_em?: string
          origem?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
      }
      outbox_entregas: {
        Row: {
          destino: string
          entregue_em: string | null
          evento_id: string
          proxima_tentativa_em: string
          reservado_em: string | null
          status: string
          tentativas: number
          ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          destino: string
          entregue_em?: string | null
          evento_id: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          destino?: string
          entregue_em?: string | null
          evento_id?: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_destinos"
            referencedColumns: ["nome"]
          },
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_fila_saude"
            referencedColumns: ["destino"]
          },
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_rota_saude"
            referencedColumns: ["destino"]
          },
          {
            foreignKeyName: "outbox_entregas_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "outbox"
            referencedColumns: ["evento_id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          aprovador_id: string | null
          banco_pagador: string | null
          chave_nf: string | null
          comprovante_url: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          dados_bancarios: Json | null
          data_agendamento: string | null
          data_aprovacao: string | null
          data_pagamento: string | null
          data_vencimento: string
          forma_pagamento: string | null
          fornecedor_id: string
          gatilho: string | null
          id: string
          idempotency_key: string | null
          numero: string
          numero_nf: string | null
          observacoes: string | null
          organization_id: string | null
          parcela: number | null
          parcela_retida_em: string | null
          pedido_id: string | null
          percentual: number | null
          prioridade: string | null
          status: string
          tenant_id: string
          updated_at: string
          valor: number
          valor_antes_do_encerramento: number | null
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          aprovador_id?: string | null
          banco_pagador?: string | null
          chave_nf?: string | null
          comprovante_url?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          dados_bancarios?: Json | null
          data_agendamento?: string | null
          data_aprovacao?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          forma_pagamento?: string | null
          fornecedor_id: string
          gatilho?: string | null
          id?: string
          idempotency_key?: string | null
          numero: string
          numero_nf?: string | null
          observacoes?: string | null
          organization_id?: string | null
          parcela?: number | null
          parcela_retida_em?: string | null
          pedido_id?: string | null
          percentual?: number | null
          prioridade?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          valor: number
          valor_antes_do_encerramento?: number | null
          valor_pago?: number | null
        }
        Update: {
          aprovador_id?: string | null
          banco_pagador?: string | null
          chave_nf?: string | null
          comprovante_url?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          dados_bancarios?: Json | null
          data_agendamento?: string | null
          data_aprovacao?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          forma_pagamento?: string | null
          fornecedor_id?: string
          gatilho?: string | null
          id?: string
          idempotency_key?: string | null
          numero?: string
          numero_nf?: string | null
          observacoes?: string | null
          organization_id?: string | null
          parcela?: number | null
          parcela_retida_em?: string | null
          pedido_id?: string | null
          percentual?: number | null
          prioridade?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          valor?: number
          valor_antes_do_encerramento?: number | null
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "pagamentos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_requests: {
        Row: {
          admin_notes: string | null
          completed_at: string | null
          email: string
          expires_at: string
          id: string
          ip_address: string | null
          reason: string | null
          requested_at: string
          reset_token: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          completed_at?: string | null
          email: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          requested_at?: string
          reset_token?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          completed_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          requested_at?: string
          reset_token?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_history: {
        Row: {
          comprovante_url: string | null
          created_at: string
          data_pagamento: string
          id: string
          observacoes: string | null
          pagamento_id: string
          registrado_por: string | null
          tenant_id: string
          valor_parcela: number
        }
        ComputedFields: never
        Insert: {
          comprovante_url?: string | null
          created_at?: string
          data_pagamento?: string
          id?: string
          observacoes?: string | null
          pagamento_id: string
          registrado_por?: string | null
          tenant_id: string
          valor_parcela?: number
        }
        Update: {
          comprovante_url?: string | null
          created_at?: string
          data_pagamento?: string
          id?: string
          observacoes?: string | null
          pagamento_id?: string
          registrado_por?: string | null
          tenant_id?: string
          valor_parcela?: number
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_itens: {
        Row: {
          codigo_fornecedor: string | null
          created_at: string
          data_previsao_producao: string | null
          descricao: string
          id: string
          ipi_rate: number | null
          ncm: string | null
          pedido_id: string
          pim_product_id: string | null
          pim_variant_id: string | null
          produto_id: string | null
          quantidade: number
          quantidade_recebida: number | null
          status_producao:
            | Database["public"]["Enums"]["status_producao_enum"]
            | null
          tenant_id: string
          unidade: string | null
          unspsc_code: string | null
          valor_total: number
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          codigo_fornecedor?: string | null
          created_at?: string
          data_previsao_producao?: string | null
          descricao: string
          id?: string
          ipi_rate?: number | null
          ncm?: string | null
          pedido_id: string
          pim_product_id?: string | null
          pim_variant_id?: string | null
          produto_id?: string | null
          quantidade?: number
          quantidade_recebida?: number | null
          status_producao?:
            | Database["public"]["Enums"]["status_producao_enum"]
            | null
          tenant_id: string
          unidade?: string | null
          unspsc_code?: string | null
          valor_total: number
          valor_unitario: number
        }
        Update: {
          codigo_fornecedor?: string | null
          created_at?: string
          data_previsao_producao?: string | null
          descricao?: string
          id?: string
          ipi_rate?: number | null
          ncm?: string | null
          pedido_id?: string
          pim_product_id?: string | null
          pim_variant_id?: string | null
          produto_id?: string | null
          quantidade?: number
          quantidade_recebida?: number | null
          status_producao?:
            | Database["public"]["Enums"]["status_producao_enum"]
            | null
          tenant_id?: string
          unidade?: string | null
          unspsc_code?: string | null
          valor_total?: number
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_unspsc_code_fkey"
            columns: ["unspsc_code"]
            isOneToOne: false
            referencedRelation: "unspsc_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      pedido_ocorrencias: {
        Row: {
          aberta_em: string
          atualizada_em: string | null
          champions_item_id: string | null
          champions_pedido_id: string | null
          data_limite_reclamacao: string | null
          desconto_combinado: number | null
          desfecho: string | null
          detalhes: NonNullable<Json>
          evento_id: string | null
          historico: NonNullable<Json>
          id: string
          ja_reprovadas: boolean | null
          motivo: string
          ocorrencia_id: string
          origem: string
          pedido_id: string
          quantidade_divergente: number | null
          recebida_em: string
          resolucao: string | null
          resolucao_automatica: boolean
          resolvida_em: string | null
          resolvida_por: string | null
          responsavel_custo: string | null
          singu_fornecedor_id: string | null
          situacao_prazo: string | null
          tenant_id: string
          valor_abatimento: number | null
          ocorrencia_hora_da_resolucao: string | null
          ocorrencia_resolucao_atual: Json | null
        }
        ComputedFields:
          | "ocorrencia_hora_da_resolucao"
          | "ocorrencia_resolucao_atual"
        Insert: {
          aberta_em: string
          atualizada_em?: string | null
          champions_item_id?: string | null
          champions_pedido_id?: string | null
          data_limite_reclamacao?: string | null
          desconto_combinado?: number | null
          desfecho?: string | null
          detalhes?: NonNullable<Json>
          evento_id?: string | null
          historico?: NonNullable<Json>
          id?: string
          ja_reprovadas?: boolean | null
          motivo: string
          ocorrencia_id: string
          origem?: string
          pedido_id: string
          quantidade_divergente?: number | null
          recebida_em?: string
          resolucao?: string | null
          resolucao_automatica?: boolean
          resolvida_em?: string | null
          resolvida_por?: string | null
          responsavel_custo?: string | null
          singu_fornecedor_id?: string | null
          situacao_prazo?: string | null
          tenant_id: string
          valor_abatimento?: number | null
        }
        Update: {
          aberta_em?: string
          atualizada_em?: string | null
          champions_item_id?: string | null
          champions_pedido_id?: string | null
          data_limite_reclamacao?: string | null
          desconto_combinado?: number | null
          desfecho?: string | null
          detalhes?: NonNullable<Json>
          evento_id?: string | null
          historico?: NonNullable<Json>
          id?: string
          ja_reprovadas?: boolean | null
          motivo?: string
          ocorrencia_id?: string
          origem?: string
          pedido_id?: string
          quantidade_divergente?: number | null
          recebida_em?: string
          resolucao?: string | null
          resolucao_automatica?: boolean
          resolvida_em?: string | null
          resolvida_por?: string | null
          responsavel_custo?: string | null
          singu_fornecedor_id?: string | null
          situacao_prazo?: string | null
          tenant_id?: string
          valor_abatimento?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pedido_ocorrencias_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          aprovador_id: string | null
          arquivado_em: string | null
          arquivado_por: string | null
          codigo_rastreamento: string | null
          coleta_autorizada_em: string | null
          coleta_autorizada_por: string | null
          coleta_tipo: string | null
          compra_retrato: Json | null
          comprador_id: string | null
          condicao_pagamento: string | null
          cotacao_id: string | null
          created_at: string
          currency: string
          data_emissao: string
          data_entrega: string | null
          data_previsao: string | null
          desconto: number | null
          devolvidas_descontadas: number | null
          encerrada_em: string | null
          encerrada_por: string | null
          encerramento_motivo: string | null
          encerramento_triagens: Json | null
          endereco_entrega: string | null
          fornecedor_id: string
          id: string
          moeda: string | null
          motivo_cancelamento: string | null
          numero: string
          observacoes: string | null
          organization_id: string | null
          producao_inicio_em: string | null
          producao_inicio_origem: string | null
          quantidade_base: number | null
          quantidade_final: number | null
          solicitacao_id: string | null
          status: string
          taxa_conversao: number | null
          tenant_id: string
          transportadora: string | null
          triagem_ok_em: string | null
          triagem_resumo: Json | null
          updated_at: string
          valor_devido: number | null
          valor_encerramento: number | null
          valor_frete: number | null
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          aprovador_id?: string | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          codigo_rastreamento?: string | null
          coleta_autorizada_em?: string | null
          coleta_autorizada_por?: string | null
          coleta_tipo?: string | null
          compra_retrato?: Json | null
          comprador_id?: string | null
          condicao_pagamento?: string | null
          cotacao_id?: string | null
          created_at?: string
          currency?: string
          data_emissao?: string
          data_entrega?: string | null
          data_previsao?: string | null
          desconto?: number | null
          devolvidas_descontadas?: number | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          encerramento_motivo?: string | null
          encerramento_triagens?: Json | null
          endereco_entrega?: string | null
          fornecedor_id: string
          id?: string
          moeda?: string | null
          motivo_cancelamento?: string | null
          numero: string
          observacoes?: string | null
          organization_id?: string | null
          producao_inicio_em?: string | null
          producao_inicio_origem?: string | null
          quantidade_base?: number | null
          quantidade_final?: number | null
          solicitacao_id?: string | null
          status?: string
          taxa_conversao?: number | null
          tenant_id: string
          transportadora?: string | null
          triagem_ok_em?: string | null
          triagem_resumo?: Json | null
          updated_at?: string
          valor_devido?: number | null
          valor_encerramento?: number | null
          valor_frete?: number | null
          valor_total: number
        }
        Update: {
          aprovador_id?: string | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          codigo_rastreamento?: string | null
          coleta_autorizada_em?: string | null
          coleta_autorizada_por?: string | null
          coleta_tipo?: string | null
          compra_retrato?: Json | null
          comprador_id?: string | null
          condicao_pagamento?: string | null
          cotacao_id?: string | null
          created_at?: string
          currency?: string
          data_emissao?: string
          data_entrega?: string | null
          data_previsao?: string | null
          desconto?: number | null
          devolvidas_descontadas?: number | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          encerramento_motivo?: string | null
          encerramento_triagens?: Json | null
          endereco_entrega?: string | null
          fornecedor_id?: string
          id?: string
          moeda?: string | null
          motivo_cancelamento?: string | null
          numero?: string
          observacoes?: string | null
          organization_id?: string | null
          producao_inicio_em?: string | null
          producao_inicio_origem?: string | null
          quantidade_base?: number | null
          quantidade_final?: number | null
          solicitacao_id?: string | null
          status?: string
          taxa_conversao?: number | null
          tenant_id?: string
          transportadora?: string | null
          triagem_ok_em?: string | null
          triagem_resumo?: Json | null
          updated_at?: string
          valor_devido?: number | null
          valor_encerramento?: number | null
          valor_frete?: number | null
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_cotacao_id_fkey"
            columns: ["cotacao_id"]
            isOneToOne: false
            referencedRelation: "cotacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_de_cotacao: {
        Row: {
          cotacao_id: string | null
          criado_em: string
          descricao: string
          foto_ref: string | null
          gifts_item_id: string
          gifts_orcamento_id: string
          gravacao: Json | null
          id: string
          motivo: string | null
          observacao: string | null
          orcamento_numero: string
          quantidade: number
          responder_ate: string | null
          respondido_em: string | null
          respondido_por: string | null
          resposta: Json | null
          revisao: number
          singu_fornecedor_sugerido_id: string | null
          status: string
          tenant_id: string
          vendedor_dp_colaborador_id: string | null
        }
        ComputedFields: never
        Insert: {
          cotacao_id?: string | null
          criado_em?: string
          descricao: string
          foto_ref?: string | null
          gifts_item_id: string
          gifts_orcamento_id: string
          gravacao?: Json | null
          id?: string
          motivo?: string | null
          observacao?: string | null
          orcamento_numero: string
          quantidade: number
          responder_ate?: string | null
          respondido_em?: string | null
          respondido_por?: string | null
          resposta?: Json | null
          revisao: number
          singu_fornecedor_sugerido_id?: string | null
          status?: string
          tenant_id: string
          vendedor_dp_colaborador_id?: string | null
        }
        Update: {
          cotacao_id?: string | null
          criado_em?: string
          descricao?: string
          foto_ref?: string | null
          gifts_item_id?: string
          gifts_orcamento_id?: string
          gravacao?: Json | null
          id?: string
          motivo?: string | null
          observacao?: string | null
          orcamento_numero?: string
          quantidade?: number
          responder_ate?: string | null
          respondido_em?: string | null
          respondido_por?: string | null
          resposta?: Json | null
          revisao?: number
          singu_fornecedor_sugerido_id?: string | null
          status?: string
          tenant_id?: string
          vendedor_dp_colaborador_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_de_cotacao_cotacao_id_fkey"
            columns: ["cotacao_id"]
            isOneToOne: false
            referencedRelation: "cotacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      penalty_escalation_config: {
        Row: {
          action_type: string
          block_days: number | null
          contract_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          level: number
          max_infractions: number | null
          min_infractions: number
          penalty_multiplier: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type?: string
          block_days?: number | null
          contract_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          level?: number
          max_infractions?: number | null
          min_infractions?: number
          penalty_multiplier?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          block_days?: number | null
          contract_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          level?: number
          max_infractions?: number | null
          min_infractions?: number
          penalty_multiplier?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "penalty_escalation_config_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "penalty_escalation_config_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          created_at: string
          description: string | null
          id: string
          module: string
          name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          description?: string | null
          id?: string
          module: string
          name: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string | null
          id?: string
          module?: string
          name?: string
        }
        Relationships: []
      }
      produto_fornecedores: {
        Row: {
          codigo_no_fornecedor: string | null
          created_at: string | null
          fornecedor_id: string
          id: string
          lead_time_estimado: number | null
          organization_id: string | null
          preco_custo: number | null
          preferencial: boolean | null
          produto_id: string
          tenant_id: string
          ultima_cotacao_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          codigo_no_fornecedor?: string | null
          created_at?: string | null
          fornecedor_id: string
          id?: string
          lead_time_estimado?: number | null
          organization_id?: string | null
          preco_custo?: number | null
          preferencial?: boolean | null
          produto_id: string
          tenant_id: string
          ultima_cotacao_id?: string | null
          updated_at?: string | null
        }
        Update: {
          codigo_no_fornecedor?: string | null
          created_at?: string | null
          fornecedor_id?: string
          id?: string
          lead_time_estimado?: number | null
          organization_id?: string | null
          preco_custo?: number | null
          preferencial?: boolean | null
          produto_id?: string
          tenant_id?: string
          ultima_cotacao_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produto_fornecedores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_fornecedores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "produto_fornecedores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_fornecedores_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_fornecedores_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      produto_personalizacoes: {
        Row: {
          created_at: string
          gifts_technique_id: string | null
          id: string
          max_area: Json | null
          max_cores: number | null
          organization_id: string | null
          posicoes_disponiveis: Json | null
          prazo_producao_dias: number | null
          preco_base: number | null
          preco_por_cor: number | null
          preco_por_posicao: number | null
          preco_por_unidade: number | null
          produto_id: string
          recomendada: boolean
          sincronizado_em: string
          tecnica_codigo: string | null
          tecnica_nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gifts_technique_id?: string | null
          id?: string
          max_area?: Json | null
          max_cores?: number | null
          organization_id?: string | null
          posicoes_disponiveis?: Json | null
          prazo_producao_dias?: number | null
          preco_base?: number | null
          preco_por_cor?: number | null
          preco_por_posicao?: number | null
          preco_por_unidade?: number | null
          produto_id: string
          recomendada?: boolean
          sincronizado_em?: string
          tecnica_codigo?: string | null
          tecnica_nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          gifts_technique_id?: string | null
          id?: string
          max_area?: Json | null
          max_cores?: number | null
          organization_id?: string | null
          posicoes_disponiveis?: Json | null
          prazo_producao_dias?: number | null
          preco_base?: number | null
          preco_por_cor?: number | null
          preco_por_posicao?: number | null
          preco_por_unidade?: number | null
          produto_id?: string
          recomendada?: boolean
          sincronizado_em?: string
          tecnica_codigo?: string | null
          tecnica_nome?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produto_personalizacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_personalizacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_personalizacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean | null
          categoria_id: string | null
          codigo: string
          codigo_cnae: string | null
          codigo_ncm: string | null
          codigo_unspsc: string | null
          created_at: string
          created_by: string | null
          descricao: string | null
          estoque_minimo: number | null
          fornecedor_preferencial_id: string | null
          gifts_product_id: string | null
          gifts_produto_id: string | null
          gifts_sincronizado_em: string | null
          id: string
          imagem_url: string | null
          lead_time_dias: number | null
          localizacao_coleta: string | null
          nome: string
          organization_id: string | null
          origem: string
          preco_medio: number | null
          preco_referencia: number | null
          tags: string[] | null
          tenant_id: string
          tipo_produto: Database["public"]["Enums"]["tipo_produto_enum"] | null
          ultimo_preco: number | null
          unidade: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          categoria_id?: string | null
          codigo: string
          codigo_cnae?: string | null
          codigo_ncm?: string | null
          codigo_unspsc?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          estoque_minimo?: number | null
          fornecedor_preferencial_id?: string | null
          gifts_product_id?: string | null
          gifts_produto_id?: string | null
          gifts_sincronizado_em?: string | null
          id?: string
          imagem_url?: string | null
          lead_time_dias?: number | null
          localizacao_coleta?: string | null
          nome: string
          organization_id?: string | null
          origem?: string
          preco_medio?: number | null
          preco_referencia?: number | null
          tags?: string[] | null
          tenant_id: string
          tipo_produto?: Database["public"]["Enums"]["tipo_produto_enum"] | null
          ultimo_preco?: number | null
          unidade?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean | null
          categoria_id?: string | null
          codigo?: string
          codigo_cnae?: string | null
          codigo_ncm?: string | null
          codigo_unspsc?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          estoque_minimo?: number | null
          fornecedor_preferencial_id?: string | null
          gifts_product_id?: string | null
          gifts_produto_id?: string | null
          gifts_sincronizado_em?: string | null
          id?: string
          imagem_url?: string | null
          lead_time_dias?: number | null
          localizacao_coleta?: string | null
          nome?: string
          organization_id?: string | null
          origem?: string
          preco_medio?: number | null
          preco_referencia?: number | null
          tags?: string[] | null
          tenant_id?: string
          tipo_produto?: Database["public"]["Enums"]["tipo_produto_enum"] | null
          ultimo_preco?: number | null
          unidade?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          current_organization_id: string | null
          department: string | null
          display_name: string | null
          email: string | null
          empresa_default_id: string | null
          full_name: string | null
          id: string
          phone: string | null
          preferred_locale: string
          tenant_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          current_organization_id?: string | null
          department?: string | null
          display_name?: string | null
          email?: string | null
          empresa_default_id?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          preferred_locale?: string
          tenant_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          current_organization_id?: string | null
          department?: string | null
          display_name?: string | null
          email?: string | null
          empresa_default_id?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          preferred_locale?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_organization_id_fkey"
            columns: ["current_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_empresa_default_id_fkey"
            columns: ["empresa_default_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      punchout_catalogs: {
        Row: {
          created_at: string
          fornecedor_id: string
          id: string
          identity: string
          is_active: boolean
          last_test_at: string | null
          last_test_status: string | null
          protocol: string
          setup_url: string
          shared_secret_encrypted: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fornecedor_id: string
          id?: string
          identity: string
          is_active?: boolean
          last_test_at?: string | null
          last_test_status?: string | null
          protocol: string
          setup_url: string
          shared_secret_encrypted: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fornecedor_id?: string
          id?: string
          identity?: string
          is_active?: boolean
          last_test_at?: string | null
          last_test_status?: string | null
          protocol?: string
          setup_url?: string
          shared_secret_encrypted?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "punchout_catalogs_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punchout_catalogs_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "punchout_catalogs_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punchout_catalogs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      punchout_sessions: {
        Row: {
          buyer_cookie: string
          cart_payload: Json | null
          catalog_id: string
          closed_at: string | null
          created_at: string
          created_solicitacao_id: string | null
          id: string
          raw_request_xml: string | null
          raw_response_xml: string | null
          return_url: string
          status: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_cookie: string
          cart_payload?: Json | null
          catalog_id: string
          closed_at?: string | null
          created_at?: string
          created_solicitacao_id?: string | null
          id?: string
          raw_request_xml?: string | null
          raw_response_xml?: string | null
          return_url: string
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          buyer_cookie?: string
          cart_payload?: Json | null
          catalog_id?: string
          closed_at?: string | null
          created_at?: string
          created_solicitacao_id?: string | null
          id?: string
          raw_request_xml?: string | null
          raw_response_xml?: string | null
          return_url?: string
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "punchout_sessions_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "punchout_catalogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punchout_sessions_created_solicitacao_id_fkey"
            columns: ["created_solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punchout_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qualification_history: {
        Row: {
          action_type: string
          created_at: string
          description: string | null
          fornecedor_id: string
          id: string
          new_value: string | null
          old_value: string | null
          performed_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          description?: string | null
          fornecedor_id: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          performed_by?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string | null
          fornecedor_id?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          performed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qualification_history_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualification_history_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "qualification_history_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      qualification_requirements: {
        Row: {
          applies_to_types: string[] | null
          category: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_mandatory: boolean
          name: string
          updated_at: string
          validity_days: number | null
          weight: number
        }
        ComputedFields: never
        Insert: {
          applies_to_types?: string[] | null
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_mandatory?: boolean
          name: string
          updated_at?: string
          validity_days?: number | null
          weight?: number
        }
        Update: {
          applies_to_types?: string[] | null
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_mandatory?: boolean
          name?: string
          updated_at?: string
          validity_days?: number | null
          weight?: number
        }
        Relationships: []
      }
      query_telemetry: {
        Row: {
          count_mode: string | null
          created_at: string
          duration_ms: number
          error_message: string | null
          id: string
          operation: string
          query_limit: number | null
          query_offset: number | null
          record_count: number | null
          rpc_name: string | null
          severity: string
          table_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          error_message?: string | null
          id?: string
          operation: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Update: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          error_message?: string | null
          id?: string
          operation?: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      rate_limit_logs: {
        Row: {
          blocked: boolean
          created_at: string
          endpoint: string
          id: string
          ip_address: string
          request_count: number
          retry_after: string | null
          user_agent: string | null
          user_id: string | null
          window_start: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          created_at?: string
          endpoint: string
          id?: string
          ip_address: string
          request_count?: number
          retry_after?: string | null
          user_agent?: string | null
          user_id?: string | null
          window_start?: string
        }
        Update: {
          blocked?: boolean
          created_at?: string
          endpoint?: string
          id?: string
          ip_address?: string
          request_count?: number
          retry_after?: string | null
          user_agent?: string | null
          user_id?: string | null
          window_start?: string
        }
        Relationships: []
      }
      receiving_checklists: {
        Row: {
          conformity_score: number
          contract_id: string | null
          created_at: string
          defects_found: string | null
          documentation_score: number
          fornecedor_id: string
          id: string
          inspection_date: string
          inspector_id: string | null
          notes: string | null
          overall_score: number
          packaging_score: number
          pedido_id: string
          photos_urls: Json | null
          quantity_score: number
          rejection_reason: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conformity_score?: number
          contract_id?: string | null
          created_at?: string
          defects_found?: string | null
          documentation_score?: number
          fornecedor_id: string
          id?: string
          inspection_date?: string
          inspector_id?: string | null
          notes?: string | null
          overall_score?: number
          packaging_score?: number
          pedido_id: string
          photos_urls?: Json | null
          quantity_score?: number
          rejection_reason?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          conformity_score?: number
          contract_id?: string | null
          created_at?: string
          defects_found?: string | null
          documentation_score?: number
          fornecedor_id?: string
          id?: string
          inspection_date?: string
          inspector_id?: string | null
          notes?: string | null
          overall_score?: number
          packaging_score?: number
          pedido_id?: string
          photos_urls?: Json | null
          quantity_score?: number
          rejection_reason?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receiving_checklists_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receiving_checklists_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receiving_checklists_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "receiving_checklists_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receiving_checklists_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receiving_checklists_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_tarefa: {
        Row: {
          ativa: boolean
          atualizado_em: string
          campos_travados: string[]
          chave_negocio: string | null
          chave_regra: string | null
          checklist_modelo: NonNullable<Json>
          coluna_id: string | null
          conclusao: string
          condicao: NonNullable<Json>
          condicao_conclusao: NonNullable<Json>
          criado_em: string
          descricao_modelo: string | null
          evento: string
          evento_conclusao: string | null
          id: string
          nome: string
          para_cada: string | null
          prazo_campo: string | null
          prazo_dias_uteis: number | null
          prazo_horas_corridas: number | null
          prioridade: string
          quadro_id: string | null
          responsavel: NonNullable<Json>
          sistema: string
          sla_horas_uteis: number | null
          time_id: string
          tipo: string
          titulo_modelo: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          campos_travados?: string[]
          chave_negocio?: string | null
          chave_regra?: string | null
          checklist_modelo?: NonNullable<Json>
          coluna_id?: string | null
          conclusao?: string
          condicao?: NonNullable<Json>
          condicao_conclusao?: NonNullable<Json>
          criado_em?: string
          descricao_modelo?: string | null
          evento: string
          evento_conclusao?: string | null
          id?: string
          nome: string
          para_cada?: string | null
          prazo_campo?: string | null
          prazo_dias_uteis?: number | null
          prazo_horas_corridas?: number | null
          prioridade?: string
          quadro_id?: string | null
          responsavel?: NonNullable<Json>
          sistema: string
          sla_horas_uteis?: number | null
          time_id: string
          tipo: string
          titulo_modelo: string
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          campos_travados?: string[]
          chave_negocio?: string | null
          chave_regra?: string | null
          checklist_modelo?: NonNullable<Json>
          coluna_id?: string | null
          conclusao?: string
          condicao?: NonNullable<Json>
          condicao_conclusao?: NonNullable<Json>
          criado_em?: string
          descricao_modelo?: string | null
          evento?: string
          evento_conclusao?: string | null
          id?: string
          nome?: string
          para_cada?: string | null
          prazo_campo?: string | null
          prazo_dias_uteis?: number | null
          prazo_horas_corridas?: number | null
          prioridade?: string
          quadro_id?: string | null
          responsavel?: NonNullable<Json>
          sistema?: string
          sla_horas_uteis?: number | null
          time_id?: string
          tipo?: string
          titulo_modelo?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_tarefa_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_tarefa_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      repurchase_suggestions: {
        Row: {
          confianca_score: number | null
          created_at: string
          descartado_motivo: string | null
          fornecedor_id: string | null
          frequencia_dias: number | null
          id: string
          pim_product_id: string | null
          preco_estimado: number | null
          produto_id: string | null
          proxima_compra_estimada: string | null
          quantidade_sugerida: number
          status: string
          tenant_id: string
          ultimo_pedido_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confianca_score?: number | null
          created_at?: string
          descartado_motivo?: string | null
          fornecedor_id?: string | null
          frequencia_dias?: number | null
          id?: string
          pim_product_id?: string | null
          preco_estimado?: number | null
          produto_id?: string | null
          proxima_compra_estimada?: string | null
          quantidade_sugerida?: number
          status?: string
          tenant_id?: string
          ultimo_pedido_id?: string | null
          updated_at?: string
        }
        Update: {
          confianca_score?: number | null
          created_at?: string
          descartado_motivo?: string | null
          fornecedor_id?: string | null
          frequencia_dias?: number | null
          id?: string
          pim_product_id?: string | null
          preco_estimado?: number | null
          produto_id?: string | null
          proxima_compra_estimada?: string | null
          quantidade_sugerida?: number
          status?: string
          tenant_id?: string
          ultimo_pedido_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repurchase_suggestions_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_suggestions_ultimo_pedido_id_fkey"
            columns: ["ultimo_pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          permission_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          permission_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          permission_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_filters: {
        Row: {
          created_at: string
          entity_type: string
          filters: NonNullable<Json>
          id: string
          is_default: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_type: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_type?: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_tracker: {
        Row: {
          actual_saving: number | null
          baseline_value: number
          created_at: string
          currency: string | null
          finance_notes: string | null
          id: string
          negotiated_value: number
          project_id: string | null
          realized_date: string | null
          tenant_id: string
          title: string
          type: Database["public"]["Enums"]["saving_type"]
          updated_at: string
          validated_by_finance: boolean | null
        }
        ComputedFields: never
        Insert: {
          actual_saving?: number | null
          baseline_value: number
          created_at?: string
          currency?: string | null
          finance_notes?: string | null
          id?: string
          negotiated_value: number
          project_id?: string | null
          realized_date?: string | null
          tenant_id: string
          title: string
          type?: Database["public"]["Enums"]["saving_type"]
          updated_at?: string
          validated_by_finance?: boolean | null
        }
        Update: {
          actual_saving?: number | null
          baseline_value?: number
          created_at?: string
          currency?: string | null
          finance_notes?: string | null
          id?: string
          negotiated_value?: number
          project_id?: string | null
          realized_date?: string | null
          tenant_id?: string
          title?: string
          type?: Database["public"]["Enums"]["saving_type"]
          updated_at?: string
          validated_by_finance?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "savings_tracker_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "sourcing_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "savings_tracker_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_provisioning_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          operation: string
          payload: Json | null
          status: string
          target_email: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          operation: string
          payload?: Json | null
          status: string
          target_email?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          operation?: string
          payload?: Json | null
          status?: string
          target_email?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_provisioning_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_rotation_schedule: {
        Row: {
          created_at: string
          description: string | null
          id: string
          last_notified_at: string | null
          last_notified_bucket: string | null
          last_rotated_at: string
          next_due_at: string
          notes: string | null
          owner_user_id: string | null
          rotation_days: number
          secret_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          last_notified_at?: string | null
          last_notified_bucket?: string | null
          last_rotated_at?: string
          next_due_at?: string
          notes?: string | null
          owner_user_id?: string | null
          rotation_days: number
          secret_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          last_notified_at?: string | null
          last_notified_bucket?: string | null
          last_rotated_at?: string
          next_due_at?: string
          notes?: string | null
          owner_user_id?: string | null
          rotation_days?: number
          secret_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_definer_baseline: {
        Row: {
          approved_at: string
          approved_by: string | null
          created_at: string
          function_name: string
          function_signature: string
          id: string
          justification: string | null
          schema_name: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by?: string | null
          created_at?: string
          function_name: string
          function_signature: string
          id?: string
          justification?: string | null
          schema_name: string
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          created_at?: string
          function_name?: string
          function_signature?: string
          id?: string
          justification?: string | null
          schema_name?: string
        }
        Relationships: []
      }
      security_logs: {
        Row: {
          created_at: string
          event_description: string | null
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          severity: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_description?: string | null
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_description?: string | null
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      signature_records: {
        Row: {
          content_sha256: string
          created_at: string
          id: string
          ip_address: string | null
          request_id: string
          signature_png: string
          signed_by: string | null
          signer_email: string | null
          signer_name: string | null
          tenant_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          content_sha256: string
          created_at?: string
          id?: string
          ip_address?: string | null
          request_id: string
          signature_png: string
          signed_by?: string | null
          signer_email?: string | null
          signer_name?: string | null
          tenant_id: string
          user_agent?: string | null
        }
        Update: {
          content_sha256?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          request_id?: string
          signature_png?: string
          signed_by?: string | null
          signer_email?: string | null
          signer_name?: string | null
          tenant_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signature_records_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "signature_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_requests: {
        Row: {
          contract_id: string | null
          created_at: string
          document_name: string
          document_type: string
          expires_at: string
          id: string
          message: string | null
          requested_by: string | null
          signed_at: string | null
          signer_email: string
          signer_name: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contract_id?: string | null
          created_at?: string
          document_name: string
          document_type?: string
          expires_at?: string
          id?: string
          message?: string | null
          requested_by?: string | null
          signed_at?: string | null
          signer_email: string
          signer_name?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          contract_id?: string | null
          created_at?: string
          document_name?: string
          document_type?: string
          expires_at?: string
          id?: string
          message?: string | null
          requested_by?: string | null
          signed_at?: string | null
          signer_email?: string
          signer_name?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_requests_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sla_config: {
        Row: {
          created_at: string
          critical_days: number
          tenant_id: string
          updated_at: string
          warning_days: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          critical_days?: number
          tenant_id: string
          updated_at?: string
          warning_days?: number
        }
        Update: {
          created_at?: string
          critical_days?: number
          tenant_id?: string
          updated_at?: string
          warning_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "sla_config_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes: {
        Row: {
          anexos: Json | null
          aprovador_id: string | null
          arquivado_em: string | null
          arquivado_por: string | null
          categoria_id: string | null
          centro_custo: string | null
          champions_item_id: string | null
          champions_pedido_id: string | null
          cost_center_id: string | null
          created_at: string
          data_aprovacao: string | null
          data_conclusao: string | null
          data_necessidade: string | null
          departamento: string | null
          descricao: string | null
          external_ref: string | null
          fornecedor_id: string | null
          grupo_material: string | null
          grupo_producao: string | null
          id: string
          justificativa: string | null
          numero: string
          observacoes: string | null
          organization_id: string | null
          origem_sistema: string | null
          papel_compra: string
          personalizacao: Json | null
          pim_product_id: string | null
          pim_variant_id: string | null
          prioridade: string
          produto_id: string | null
          produto_sku: string | null
          quantidade: number
          quantidade_compra: number | null
          solicitante_id: string | null
          status: string
          tenant_id: string
          tipo: string
          titulo: string
          triagem_em: string | null
          triagem_motivo: string | null
          unidade: string | null
          updated_at: string
          valor_aprovado: number | null
          valor_estimado: number | null
          vendedor_email: string | null
          vendedor_nome: string | null
        }
        ComputedFields: never
        Insert: {
          anexos?: Json | null
          aprovador_id?: string | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          categoria_id?: string | null
          centro_custo?: string | null
          champions_item_id?: string | null
          champions_pedido_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          data_aprovacao?: string | null
          data_conclusao?: string | null
          data_necessidade?: string | null
          departamento?: string | null
          descricao?: string | null
          external_ref?: string | null
          fornecedor_id?: string | null
          grupo_material?: string | null
          grupo_producao?: string | null
          id?: string
          justificativa?: string | null
          numero: string
          observacoes?: string | null
          organization_id?: string | null
          origem_sistema?: string | null
          papel_compra?: string
          personalizacao?: Json | null
          pim_product_id?: string | null
          pim_variant_id?: string | null
          prioridade?: string
          produto_id?: string | null
          produto_sku?: string | null
          quantidade?: number
          quantidade_compra?: number | null
          solicitante_id?: string | null
          status?: string
          tenant_id: string
          tipo?: string
          titulo: string
          triagem_em?: string | null
          triagem_motivo?: string | null
          unidade?: string | null
          updated_at?: string
          valor_aprovado?: number | null
          valor_estimado?: number | null
          vendedor_email?: string | null
          vendedor_nome?: string | null
        }
        Update: {
          anexos?: Json | null
          aprovador_id?: string | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          categoria_id?: string | null
          centro_custo?: string | null
          champions_item_id?: string | null
          champions_pedido_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          data_aprovacao?: string | null
          data_conclusao?: string | null
          data_necessidade?: string | null
          departamento?: string | null
          descricao?: string | null
          external_ref?: string | null
          fornecedor_id?: string | null
          grupo_material?: string | null
          grupo_producao?: string | null
          id?: string
          justificativa?: string | null
          numero?: string
          observacoes?: string | null
          organization_id?: string | null
          origem_sistema?: string | null
          papel_compra?: string
          personalizacao?: Json | null
          pim_product_id?: string | null
          pim_variant_id?: string | null
          prioridade?: string
          produto_id?: string | null
          produto_sku?: string | null
          quantidade?: number
          quantidade_compra?: number | null
          solicitante_id?: string | null
          status?: string
          tenant_id?: string
          tipo?: string
          titulo?: string
          triagem_em?: string | null
          triagem_motivo?: string | null
          unidade?: string | null
          updated_at?: string
          valor_aprovado?: number | null
          valor_estimado?: number | null
          vendedor_email?: string | null
          vendedor_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "solicitacoes_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "v_produtos_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_awards: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          event_id: string
          fornecedor_id: string
          id: string
          justificativa: string
          lot_id: string | null
          pedido_id: string | null
          saving_estimado: number | null
          tenant_id: string
          valor_adjudicado: number
          winner_response_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          event_id: string
          fornecedor_id: string
          id?: string
          justificativa: string
          lot_id?: string | null
          pedido_id?: string | null
          saving_estimado?: number | null
          tenant_id: string
          valor_adjudicado: number
          winner_response_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          event_id?: string
          fornecedor_id?: string
          id?: string
          justificativa?: string
          lot_id?: string | null
          pedido_id?: string | null
          saving_estimado?: number | null
          tenant_id?: string
          valor_adjudicado?: number
          winner_response_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_awards_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "sourcing_awards_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "sourcing_event_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_awards_winner_response_id_fkey"
            columns: ["winner_response_id"]
            isOneToOne: false
            referencedRelation: "sourcing_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_event_criteria: {
        Row: {
          config: Json | null
          created_at: string
          event_id: string
          formula: string
          id: string
          nome: string
          peso: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          created_at?: string
          event_id: string
          formula?: string
          id?: string
          nome: string
          peso: number
          tenant_id: string
        }
        Update: {
          config?: Json | null
          created_at?: string
          event_id?: string
          formula?: string
          id?: string
          nome?: string
          peso?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_event_criteria_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_event_criteria_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_event_lots: {
        Row: {
          codigo: string | null
          created_at: string
          descricao: string | null
          especificacoes: Json | null
          event_id: string
          id: string
          nome: string
          ordem: number
          preco_referencia: number | null
          quantidade: number
          tenant_id: string
          unidade: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string
          descricao?: string | null
          especificacoes?: Json | null
          event_id: string
          id?: string
          nome: string
          ordem?: number
          preco_referencia?: number | null
          quantidade?: number
          tenant_id: string
          unidade?: string
        }
        Update: {
          codigo?: string | null
          created_at?: string
          descricao?: string | null
          especificacoes?: Json | null
          event_id?: string
          id?: string
          nome?: string
          ordem?: number
          preco_referencia?: number | null
          quantidade?: number
          tenant_id?: string
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_event_lots_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_event_lots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_event_questions: {
        Row: {
          ajuda: string | null
          created_at: string
          event_id: string
          id: string
          obrigatoria: boolean
          opcoes: Json | null
          ordem: number
          pergunta: string
          peso: number
          tenant_id: string
          type: Database["public"]["Enums"]["question_type"]
          validacao: Json | null
        }
        ComputedFields: never
        Insert: {
          ajuda?: string | null
          created_at?: string
          event_id: string
          id?: string
          obrigatoria?: boolean
          opcoes?: Json | null
          ordem?: number
          pergunta: string
          peso?: number
          tenant_id: string
          type: Database["public"]["Enums"]["question_type"]
          validacao?: Json | null
        }
        Update: {
          ajuda?: string | null
          created_at?: string
          event_id?: string
          id?: string
          obrigatoria?: boolean
          opcoes?: Json | null
          ordem?: number
          pergunta?: string
          peso?: number
          tenant_id?: string
          type?: Database["public"]["Enums"]["question_type"]
          validacao?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_event_questions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_event_questions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_events: {
        Row: {
          auction_config: Json | null
          award_deadline: string | null
          budget_estimate: number | null
          category_id: string | null
          closes_at: string
          created_at: string
          currency: string
          description: string | null
          evaluation_deadline: string | null
          id: string
          metadata: Json | null
          numero: string
          organization_id: string | null
          owner_id: string
          sealed_bid: boolean
          starts_at: string | null
          status: Database["public"]["Enums"]["sourcing_status"]
          tenant_id: string
          title: string
          type: Database["public"]["Enums"]["sourcing_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auction_config?: Json | null
          award_deadline?: string | null
          budget_estimate?: number | null
          category_id?: string | null
          closes_at: string
          created_at?: string
          currency?: string
          description?: string | null
          evaluation_deadline?: string | null
          id?: string
          metadata?: Json | null
          numero: string
          organization_id?: string | null
          owner_id: string
          sealed_bid?: boolean
          starts_at?: string | null
          status?: Database["public"]["Enums"]["sourcing_status"]
          tenant_id: string
          title: string
          type: Database["public"]["Enums"]["sourcing_type"]
          updated_at?: string
        }
        Update: {
          auction_config?: Json | null
          award_deadline?: string | null
          budget_estimate?: number | null
          category_id?: string | null
          closes_at?: string
          created_at?: string
          currency?: string
          description?: string | null
          evaluation_deadline?: string | null
          id?: string
          metadata?: Json | null
          numero?: string
          organization_id?: string | null
          owner_id?: string
          sealed_bid?: boolean
          starts_at?: string | null
          status?: Database["public"]["Enums"]["sourcing_status"]
          tenant_id?: string
          title?: string
          type?: Database["public"]["Enums"]["sourcing_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_invitations: {
        Row: {
          declined_at: string | null
          declined_reason: string | null
          email_contato: string
          event_id: string
          fornecedor_id: string
          id: string
          invited_at: string
          last_reminder_at: string | null
          nome_contato: string | null
          reminder_count: number
          status: Database["public"]["Enums"]["invitation_status"]
          tenant_id: string
          token: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          declined_at?: string | null
          declined_reason?: string | null
          email_contato: string
          event_id: string
          fornecedor_id: string
          id?: string
          invited_at?: string
          last_reminder_at?: string | null
          nome_contato?: string | null
          reminder_count?: number
          status?: Database["public"]["Enums"]["invitation_status"]
          tenant_id: string
          token: string
          viewed_at?: string | null
        }
        Update: {
          declined_at?: string | null
          declined_reason?: string | null
          email_contato?: string
          event_id?: string
          fornecedor_id?: string
          id?: string
          invited_at?: string
          last_reminder_at?: string | null
          nome_contato?: string | null
          reminder_count?: number
          status?: Database["public"]["Enums"]["invitation_status"]
          tenant_id?: string
          token?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_invitations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_invitations_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_invitations_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "sourcing_invitations_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_projects: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          end_date: string | null
          estimated_spend: number | null
          id: string
          owner_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["sourcing_project_status"]
          target_saving_pct: number | null
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          estimated_spend?: number | null
          id?: string
          owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["sourcing_project_status"]
          target_saving_pct?: number | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          estimated_spend?: number | null
          id?: string
          owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["sourcing_project_status"]
          target_saving_pct?: number | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_projects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_projects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_response_items: {
        Row: {
          id: string
          lot_id: string
          marca: string | null
          metadata: Json | null
          modelo: string | null
          prazo_dias: number | null
          preco_total: number
          preco_unitario: number
          response_id: string
          tenant_id: string
          validade_dias: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          lot_id: string
          marca?: string | null
          metadata?: Json | null
          modelo?: string | null
          prazo_dias?: number | null
          preco_total: number
          preco_unitario: number
          response_id: string
          tenant_id: string
          validade_dias?: number | null
        }
        Update: {
          id?: string
          lot_id?: string
          marca?: string | null
          metadata?: Json | null
          modelo?: string | null
          prazo_dias?: number | null
          preco_total?: number
          preco_unitario?: number
          response_id?: string
          tenant_id?: string
          validade_dias?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_response_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "sourcing_event_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_response_items_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "sourcing_responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_response_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sourcing_responses: {
        Row: {
          created_at: string
          event_id: string
          fornecedor_id: string
          id: string
          invitation_id: string
          observacoes: string | null
          ranking: number | null
          respostas: NonNullable<Json>
          submitted_at: string | null
          tenant_id: string
          termos_aceitos: boolean
          total_preco: number | null
          total_score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          fornecedor_id: string
          id?: string
          invitation_id: string
          observacoes?: string | null
          ranking?: number | null
          respostas?: NonNullable<Json>
          submitted_at?: string | null
          tenant_id: string
          termos_aceitos?: boolean
          total_preco?: number | null
          total_score?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          fornecedor_id?: string
          id?: string
          invitation_id?: string
          observacoes?: string | null
          ranking?: number | null
          respostas?: NonNullable<Json>
          submitted_at?: string | null
          tenant_id?: string
          termos_aceitos?: boolean
          total_preco?: number | null
          total_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_responses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sourcing_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_responses_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_responses_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "sourcing_responses_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_responses_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "sourcing_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sourcing_responses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      spot_api_sync_log: {
        Row: {
          action: string | null
          called_at: string
          created_at: string
          duration_ms: number | null
          endpoint: string
          error_code: string | null
          error_message: string | null
          id: string
          records_processed: number
          status: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          called_at?: string
          created_at?: string
          duration_ms?: number | null
          endpoint: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          records_processed?: number
          status?: string
        }
        Update: {
          action?: string | null
          called_at?: string
          created_at?: string
          duration_ms?: number | null
          endpoint?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          records_processed?: number
          status?: string
        }
        Relationships: []
      }
      spot_pedidos: {
        Row: {
          codigo_rastreamento: string | null
          created_at: string
          data_pedido: string | null
          detalhes_url: string | null
          estimated_ship_date: string | null
          id: string
          internal_reference: string | null
          itens: Json | null
          last_synced_at: string
          referencia_cliente: string | null
          spot_order_id: string
          status: string
          status_color: string | null
          status_synced_at: string | null
          tenant_id: string | null
          transportadora: string | null
          updated_at: string
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          codigo_rastreamento?: string | null
          created_at?: string
          data_pedido?: string | null
          detalhes_url?: string | null
          estimated_ship_date?: string | null
          id?: string
          internal_reference?: string | null
          itens?: Json | null
          last_synced_at?: string
          referencia_cliente?: string | null
          spot_order_id: string
          status?: string
          status_color?: string | null
          status_synced_at?: string | null
          tenant_id?: string | null
          transportadora?: string | null
          updated_at?: string
          valor_total?: number | null
        }
        Update: {
          codigo_rastreamento?: string | null
          created_at?: string
          data_pedido?: string | null
          detalhes_url?: string | null
          estimated_ship_date?: string | null
          id?: string
          internal_reference?: string | null
          itens?: Json | null
          last_synced_at?: string
          referencia_cliente?: string | null
          spot_order_id?: string
          status?: string
          status_color?: string | null
          status_synced_at?: string | null
          tenant_id?: string | null
          transportadora?: string | null
          updated_at?: string
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "spot_pedidos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      spot_sessions: {
        Row: {
          created_at: string
          id: string
          is_valid: boolean
          last_used_at: string
          metadata: Json | null
          session_cookie: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_valid?: boolean
          last_used_at?: string
          metadata?: Json | null
          session_cookie: string
        }
        Update: {
          created_at?: string
          id?: string
          is_valid?: boolean
          last_used_at?: string
          metadata?: Json | null
          session_cookie?: string
        }
        Relationships: []
      }
      sso_configurations: {
        Row: {
          created_at: string
          default_role: Database["public"]["Enums"]["app_role"]
          email_domains: string[]
          id: string
          idp_metadata_url: string | null
          is_active: boolean
          protocol: string
          scim_token_hash: string | null
          scim_token_last4: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_role?: Database["public"]["Enums"]["app_role"]
          email_domains: string[]
          id?: string
          idp_metadata_url?: string | null
          is_active?: boolean
          protocol: string
          scim_token_hash?: string | null
          scim_token_last4?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_role?: Database["public"]["Enums"]["app_role"]
          email_domains?: string[]
          id?: string
          idp_metadata_url?: string | null
          is_active?: boolean
          protocol?: string
          scim_token_hash?: string | null
          scim_token_last4?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sso_configurations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stale_alert_tolerancia: {
        Row: {
          alert_type: string
          horas: number
          motivo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          horas: number
          motivo: string
          updated_at?: string
        }
        Update: {
          alert_type?: string
          horas?: number
          motivo?: string
          updated_at?: string
        }
        Relationships: []
      }
      supplier_bonifications: {
        Row: {
          bonification_type: string
          compliance_rate: number | null
          contract_id: string | null
          created_at: string
          fornecedor_id: string
          granted_by: string | null
          id: string
          is_active: boolean
          on_time_deliveries: number | null
          period_end: string | null
          period_start: string
          reason: string
          tenant_id: string
          total_deliveries: number | null
          updated_at: string
          value_percent: number | null
        }
        ComputedFields: never
        Insert: {
          bonification_type?: string
          compliance_rate?: number | null
          contract_id?: string | null
          created_at?: string
          fornecedor_id: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          on_time_deliveries?: number | null
          period_end?: string | null
          period_start?: string
          reason: string
          tenant_id: string
          total_deliveries?: number | null
          updated_at?: string
          value_percent?: number | null
        }
        Update: {
          bonification_type?: string
          compliance_rate?: number | null
          contract_id?: string | null
          created_at?: string
          fornecedor_id?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          on_time_deliveries?: number | null
          period_end?: string | null
          period_start?: string
          reason?: string
          tenant_id?: string
          total_deliveries?: number | null
          updated_at?: string
          value_percent?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_bonifications_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_bonifications_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_bonifications_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "supplier_bonifications_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_bonifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_documents: {
        Row: {
          created_at: string
          expiry_date: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          fornecedor_id: string
          id: string
          issue_date: string | null
          rejection_reason: string | null
          requirement_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          tenant_id: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expiry_date?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          fornecedor_id: string
          id?: string
          issue_date?: string | null
          rejection_reason?: string | null
          requirement_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          expiry_date?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          fornecedor_id?: string
          id?: string
          issue_date?: string | null
          rejection_reason?: string | null
          requirement_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "supplier_documents_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "qualification_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_qualification_scores: {
        Row: {
          blocked_at: string | null
          blocked_by: string | null
          blocked_reason: string | null
          compliance_score: number
          created_at: string
          document_score: number
          documents_approved: number | null
          documents_expired: number | null
          documents_pending: number | null
          documents_rejected: number | null
          expiry_score: number
          fornecedor_id: string
          id: string
          last_calculated_at: string
          next_expiry_date: string | null
          overall_score: number
          qualification_status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          compliance_score?: number
          created_at?: string
          document_score?: number
          documents_approved?: number | null
          documents_expired?: number | null
          documents_pending?: number | null
          documents_rejected?: number | null
          expiry_score?: number
          fornecedor_id: string
          id?: string
          last_calculated_at?: string
          next_expiry_date?: string | null
          overall_score?: number
          qualification_status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          compliance_score?: number
          created_at?: string
          document_score?: number
          documents_approved?: number | null
          documents_expired?: number | null
          documents_pending?: number | null
          documents_rejected?: number | null
          expiry_score?: number
          fornecedor_id?: string
          id?: string
          last_calculated_at?: string
          next_expiry_date?: string | null
          overall_score?: number
          qualification_status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_qualification_scores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_qualification_scores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "supplier_qualification_scores_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: true
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_qualification_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      system_alerts: {
        Row: {
          alert_type: string
          created_at: string | null
          description: string | null
          dispatch_error: string | null
          dispatch_lease_until: string | null
          dispatch_status: string | null
          dispatched_at: string | null
          id: string
          message: string | null
          metadata: Json | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string | null
          tenant_id: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string | null
          description?: string | null
          dispatch_error?: string | null
          dispatch_lease_until?: string | null
          dispatch_status?: string | null
          dispatched_at?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          source?: string | null
          tenant_id?: string | null
          title?: string | null
        }
        Update: {
          alert_type?: string
          created_at?: string | null
          description?: string | null
          dispatch_error?: string | null
          dispatch_lease_until?: string | null
          dispatch_status?: string | null
          dispatched_at?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string | null
          tenant_id?: string | null
          title?: string | null
        }
        Relationships: []
      }
      table_size_snapshots: {
        Row: {
          captured_at: string
          id: string
          index_bytes: number
          row_estimate: number
          schema_name: string
          table_bytes: number
          table_name: string
          toast_bytes: number
          total_bytes: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          index_bytes: number
          row_estimate?: number
          schema_name: string
          table_bytes: number
          table_name: string
          toast_bytes?: number
          total_bytes: number
        }
        Update: {
          captured_at?: string
          id?: string
          index_bytes?: number
          row_estimate?: number
          schema_name?: string
          table_bytes?: number
          table_name?: string
          toast_bytes?: number
          total_bytes?: number
        }
        Relationships: []
      }
      tarefa_anexos: {
        Row: {
          caminho: string
          criado_em: string
          enviado_por_id: string
          hash_sha256: string | null
          id: string
          nome: string | null
          tamanho_bytes: number | null
          tarefa_id: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
          enviado_por_id: string
          hash_sha256?: string | null
          id?: string
          nome?: string | null
          tamanho_bytes?: number | null
          tarefa_id: string
          tipo?: string | null
        }
        Update: {
          caminho?: string
          criado_em?: string
          enviado_por_id?: string
          hash_sha256?: string | null
          id?: string
          nome?: string | null
          tamanho_bytes?: number | null
          tarefa_id?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_anexos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_carteira: {
        Row: {
          atualizado_em: string
          origem_evento_id: string | null
          singu_empresa_id: string
          transferida_em: string
          vendedor_colaborador_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          origem_evento_id?: string | null
          singu_empresa_id: string
          transferida_em: string
          vendedor_colaborador_id?: string | null
        }
        Update: {
          atualizado_em?: string
          origem_evento_id?: string | null
          singu_empresa_id?: string
          transferida_em?: string
          vendedor_colaborador_id?: string | null
        }
        Relationships: []
      }
      tarefa_checklist: {
        Row: {
          feito: boolean
          feito_em: string | null
          feito_por_id: string | null
          id: string
          item: string
          obrigatorio: boolean
          posicao: number
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          feito?: boolean
          feito_em?: string | null
          feito_por_id?: string | null
          id?: string
          item: string
          obrigatorio?: boolean
          posicao?: number
          tarefa_id: string
        }
        Update: {
          feito?: boolean
          feito_em?: string | null
          feito_por_id?: string | null
          id?: string
          item?: string
          obrigatorio?: boolean
          posicao?: number
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_checklist_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_colunas: {
        Row: {
          ativo: boolean
          id: string
          limite_cartoes: number | null
          nome: string
          posicao: number
          quadro_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          limite_cartoes?: number | null
          nome: string
          posicao?: number
          quadro_id: string
          status: string
        }
        Update: {
          ativo?: boolean
          id?: string
          limite_cartoes?: number | null
          nome?: string
          posicao?: number
          quadro_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_colunas_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_comentarios: {
        Row: {
          autor_id: string | null
          autor_tipo: string
          criado_em: string
          id: string
          mencoes: string[]
          robo_id: string | null
          tarefa_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_tipo?: string
          criado_em?: string
          id?: string
          mencoes?: string[]
          robo_id?: string | null
          tarefa_id: string
          texto: string
        }
        Update: {
          autor_id?: string | null
          autor_tipo?: string
          criado_em?: string
          id?: string
          mencoes?: string[]
          robo_id?: string | null
          tarefa_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_comentarios_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_config: {
        Row: {
          atualizado_em: string
          chave: string
          descricao: string | null
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          descricao?: string | null
          valor: NonNullable<Json>
        }
        Update: {
          atualizado_em?: string
          chave?: string
          descricao?: string | null
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      tarefa_eventos: {
        Row: {
          autor_id: string | null
          criado_em: string
          dados: NonNullable<Json>
          seq: number
          tarefa_id: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          criado_em?: string
          dados?: NonNullable<Json>
          seq?: never
          tarefa_id: string
          tipo: string
          versao: number
        }
        Update: {
          autor_id?: string | null
          criado_em?: string
          dados?: NonNullable<Json>
          seq?: never
          tarefa_id?: string
          tipo?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_eventos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_feriados: {
        Row: {
          atualizado_em: string
          cidade: string | null
          data: string
          dp_feriado_id: string | null
          id: string
          nome: string | null
          origem: string | null
          removido_em: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cidade?: string | null
          data: string
          dp_feriado_id?: string | null
          id?: string
          nome?: string | null
          origem?: string | null
          removido_em?: string | null
          uf?: string | null
        }
        Update: {
          atualizado_em?: string
          cidade?: string | null
          data?: string
          dp_feriado_id?: string | null
          id?: string
          nome?: string | null
          origem?: string | null
          removido_em?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      tarefa_ferias: {
        Row: {
          atualizado_em: string
          colaborador_id: string
          dp_ferias_id: string
          fim: string
          inicio: string
          ocorrido_em: string
          situacao: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          colaborador_id: string
          dp_ferias_id: string
          fim: string
          inicio: string
          ocorrido_em: string
          situacao: string
        }
        Update: {
          atualizado_em?: string
          colaborador_id?: string
          dp_ferias_id?: string
          fim?: string
          inicio?: string
          ocorrido_em?: string
          situacao?: string
        }
        Relationships: []
      }
      tarefa_inbox: {
        Row: {
          dados: NonNullable<Json>
          evento_id: string
          origem: string | null
          processado_em: string | null
          recebido_em: string
          resultado: Json | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          dados?: NonNullable<Json>
          evento_id: string
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          resultado?: Json | null
          tipo: string
        }
        Update: {
          dados?: NonNullable<Json>
          evento_id?: string
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          resultado?: Json | null
          tipo?: string
        }
        Relationships: []
      }
      tarefa_modelos_aviso: {
        Row: {
          aprovado_em: string | null
          aprovado_por_id: string | null
          ativo: boolean
          canal: string
          criado_em: string
          id: string
          nome: string
          sistema: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por_id?: string | null
          ativo?: boolean
          canal?: string
          criado_em?: string
          id?: string
          nome: string
          sistema: string
          texto: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por_id?: string | null
          ativo?: boolean
          canal?: string
          criado_em?: string
          id?: string
          nome?: string
          sistema?: string
          texto?: string
        }
        Relationships: []
      }
      tarefa_motivos_cancelamento: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          motivo: string
          posicao: number
          quadro_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          motivo: string
          posicao?: number
          quadro_id?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          motivo?: string
          posicao?: number
          quadro_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_motivos_cancelamento_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_papeis_vagos: {
        Row: {
          aberta_em: string
          escopo: string
          fechada_em: string | null
          papel: string
          sistema: string | null
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string
          escopo: string
          fechada_em?: string | null
          papel: string
          sistema?: string | null
          tarefa_id: string
        }
        Update: {
          aberta_em?: string
          escopo?: string
          fechada_em?: string | null
          papel?: string
          sistema?: string | null
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_papeis_vagos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: true
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_quadros: {
        Row: {
          ativo: boolean
          cargo_id: string | null
          criado_em: string
          departamento_id: string | null
          distribuicao: string
          exigir_resultado: string
          id: string
          limite_por_pessoa: number | null
          nome: string
          posicao: number
          sistema: string
          slug: string | null
          time_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo_id?: string | null
          criado_em?: string
          departamento_id?: string | null
          distribuicao?: string
          exigir_resultado?: string
          id?: string
          limite_por_pessoa?: number | null
          nome: string
          posicao?: number
          sistema: string
          slug?: string | null
          time_id: string
          tipo?: string
        }
        Update: {
          ativo?: boolean
          cargo_id?: string | null
          criado_em?: string
          departamento_id?: string | null
          distribuicao?: string
          exigir_resultado?: string
          id?: string
          limite_por_pessoa?: number | null
          nome?: string
          posicao?: number
          sistema?: string
          slug?: string | null
          time_id?: string
          tipo?: string
        }
        Relationships: []
      }
      tarefa_robo_execucoes: {
        Row: {
          chave_unica: string
          criado_em: string
          dados: NonNullable<Json>
          gatilho: string
          id: string
          profundidade: number
          proxima_em: string
          robo_id: string
          robo_versao: number
          status: string
          tarefa_alerta_id: string | null
          tarefa_id: string
          tentativas: number
          terminada_em: string | null
          ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          chave_unica: string
          criado_em?: string
          dados?: NonNullable<Json>
          gatilho: string
          id?: string
          profundidade?: number
          proxima_em?: string
          robo_id: string
          robo_versao: number
          status?: string
          tarefa_alerta_id?: string | null
          tarefa_id: string
          tentativas?: number
          terminada_em?: string | null
          ultimo_erro?: string | null
        }
        Update: {
          chave_unica?: string
          criado_em?: string
          dados?: NonNullable<Json>
          gatilho?: string
          id?: string
          profundidade?: number
          proxima_em?: string
          robo_id?: string
          robo_versao?: number
          status?: string
          tarefa_alerta_id?: string | null
          tarefa_id?: string
          tentativas?: number
          terminada_em?: string | null
          ultimo_erro?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_execucoes_robo_id_fkey"
            columns: ["robo_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robo_execucoes_tarefa_alerta_id_fkey"
            columns: ["tarefa_alerta_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robo_execucoes_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robo_passos: {
        Row: {
          acao: string | null
          criado_em: string
          detalhe: NonNullable<Json>
          erro: string | null
          execucao_id: string
          id: number
          ordem: number
          status: string
          tentativa: number
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          criado_em?: string
          detalhe?: NonNullable<Json>
          erro?: string | null
          execucao_id: string
          id?: never
          ordem: number
          status: string
          tentativa: number
        }
        Update: {
          acao?: string | null
          criado_em?: string
          detalhe?: NonNullable<Json>
          erro?: string | null
          execucao_id?: string
          id?: never
          ordem?: number
          status?: string
          tentativa?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_passos_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robo_execucoes"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robo_versoes: {
        Row: {
          dados: NonNullable<Json>
          gravado_em: string
          robo_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          dados: NonNullable<Json>
          gravado_em?: string
          robo_id: string
          versao: number
        }
        Update: {
          dados?: NonNullable<Json>
          gravado_em?: string
          robo_id?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_versoes_robo_id_fkey"
            columns: ["robo_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robos"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robos: {
        Row: {
          acoes: NonNullable<Json>
          ativo: boolean
          atualizado_em: string
          campo: string | null
          chave_negocio: string | null
          coluna_id: string | null
          condicao: NonNullable<Json>
          criado_em: string
          evento: string | null
          gatilho: string
          id: string
          nome: string
          quadro_id: string | null
          regra_id: string | null
          sistema: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          acoes: NonNullable<Json>
          ativo?: boolean
          atualizado_em?: string
          campo?: string | null
          chave_negocio?: string | null
          coluna_id?: string | null
          condicao?: NonNullable<Json>
          criado_em?: string
          evento?: string | null
          gatilho: string
          id?: string
          nome: string
          quadro_id?: string | null
          regra_id?: string | null
          sistema: string
          versao?: number
        }
        Update: {
          acoes?: NonNullable<Json>
          ativo?: boolean
          atualizado_em?: string
          campo?: string | null
          chave_negocio?: string | null
          coluna_id?: string | null
          condicao?: NonNullable<Json>
          criado_em?: string
          evento?: string | null
          gatilho?: string
          id?: string
          nome?: string
          quadro_id?: string | null
          regra_id?: string | null
          sistema?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robos_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robos_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robos_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_tarefa"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_rodizio_posicao: {
        Row: {
          atualizado_em: string
          chave: string
          ultimo_colaborador_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          ultimo_colaborador_id?: string | null
        }
        Update: {
          atualizado_em?: string
          chave?: string
          ultimo_colaborador_id?: string | null
        }
        Relationships: []
      }
      tarefa_times_dp: {
        Row: {
          atualizado_em: string
          dp_departamento: string
          time_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          dp_departamento: string
          time_id: string
        }
        Update: {
          atualizado_em?: string
          dp_departamento?: string
          time_id?: string
        }
        Relationships: []
      }
      tarefas: {
        Row: {
          avisado_em: string | null
          campos_travados: string[]
          chave_idempotencia: string | null
          coluna_id: string | null
          coluna_retida_id: string | null
          compra_id: string | null
          concluida_em: string | null
          conclusao: string
          created_at: string
          criado_por_id: string | null
          cronometro_iniciado_em: string | null
          descricao: string | null
          estimativa_minutos: number | null
          etiquetas: string[]
          evento_conclusao: string | null
          fim_previsto: string | null
          id: string
          iniciada_em: string | null
          inicio_previsto: string | null
          item_id: string | null
          lembrar_em: string | null
          motivo_cancelamento: string | null
          motivo_espera: string | null
          origem_evento: string | null
          origem_evento_id: string | null
          os_id: string | null
          pedido_id: string | null
          posicao: number
          prazo: string | null
          prioridade: string
          quadro_id: string | null
          recurso_id: string | null
          ref_id: string | null
          ref_tipo: string | null
          regra_id: string | null
          responsavel_id: string | null
          responsavel_origem: string | null
          resultado: string | null
          sistema: string
          sla_horas_uteis: number | null
          status: string
          status_mudou_em: string
          tarefa_mae_id: string | null
          tarefa_mae_sistema: string | null
          tempo_gasto_minutos: number
          time_id: string | null
          tipo: string
          titulo: string
          updated_at: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string | null
          campos_travados?: string[]
          chave_idempotencia?: string | null
          coluna_id?: string | null
          coluna_retida_id?: string | null
          compra_id?: string | null
          concluida_em?: string | null
          conclusao?: string
          created_at?: string
          criado_por_id?: string | null
          cronometro_iniciado_em?: string | null
          descricao?: string | null
          estimativa_minutos?: number | null
          etiquetas?: string[]
          evento_conclusao?: string | null
          fim_previsto?: string | null
          id?: string
          iniciada_em?: string | null
          inicio_previsto?: string | null
          item_id?: string | null
          lembrar_em?: string | null
          motivo_cancelamento?: string | null
          motivo_espera?: string | null
          origem_evento?: string | null
          origem_evento_id?: string | null
          os_id?: string | null
          pedido_id?: string | null
          posicao?: number
          prazo?: string | null
          prioridade?: string
          quadro_id?: string | null
          recurso_id?: string | null
          ref_id?: string | null
          ref_tipo?: string | null
          regra_id?: string | null
          responsavel_id?: string | null
          responsavel_origem?: string | null
          resultado?: string | null
          sistema: string
          sla_horas_uteis?: number | null
          status?: string
          status_mudou_em?: string
          tarefa_mae_id?: string | null
          tarefa_mae_sistema?: string | null
          tempo_gasto_minutos?: number
          time_id?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
          versao?: number
        }
        Update: {
          avisado_em?: string | null
          campos_travados?: string[]
          chave_idempotencia?: string | null
          coluna_id?: string | null
          coluna_retida_id?: string | null
          compra_id?: string | null
          concluida_em?: string | null
          conclusao?: string
          created_at?: string
          criado_por_id?: string | null
          cronometro_iniciado_em?: string | null
          descricao?: string | null
          estimativa_minutos?: number | null
          etiquetas?: string[]
          evento_conclusao?: string | null
          fim_previsto?: string | null
          id?: string
          iniciada_em?: string | null
          inicio_previsto?: string | null
          item_id?: string | null
          lembrar_em?: string | null
          motivo_cancelamento?: string | null
          motivo_espera?: string | null
          origem_evento?: string | null
          origem_evento_id?: string | null
          os_id?: string | null
          pedido_id?: string | null
          posicao?: number
          prazo?: string | null
          prioridade?: string
          quadro_id?: string | null
          recurso_id?: string | null
          ref_id?: string | null
          ref_tipo?: string | null
          regra_id?: string | null
          responsavel_id?: string | null
          responsavel_origem?: string | null
          resultado?: string | null
          sistema?: string
          sla_horas_uteis?: number | null
          status?: string
          status_mudou_em?: string
          tarefa_mae_id?: string | null
          tarefa_mae_sistema?: string | null
          tempo_gasto_minutos?: number
          time_id?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefas_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_coluna_retida_id_fkey"
            columns: ["coluna_retida_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_tarefa"
            referencedColumns: ["id"]
          },
        ]
      }
      telemetry_logs: {
        Row: {
          client_ip: string | null
          context: Json | null
          created_at: string
          id: string
          level: Database["public"]["Enums"]["log_level"]
          message: string
          request_id: string | null
          tenant_id: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_ip?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          level: Database["public"]["Enums"]["log_level"]
          message: string
          request_id?: string | null
          tenant_id?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          client_ip?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          level?: Database["public"]["Enums"]["log_level"]
          message?: string
          request_id?: string | null
          tenant_id?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      temp_file_snapshots: {
        Row: {
          captured_at: string
          datname: string
          id: number
          stats_reset: string | null
          temp_bytes: number
          temp_files: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          datname: string
          id?: number
          stats_reset?: string | null
          temp_bytes: number
          temp_files: number
        }
        Update: {
          captured_at?: string
          datname?: string
          id?: number
          stats_reset?: string | null
          temp_bytes?: number
          temp_files?: number
        }
        Relationships: []
      }
      tenants: {
        Row: {
          cnpj: string | null
          cor_identificacao: string | null
          created_at: string
          default_currency: string
          default_locale: string
          empresa_codigo: string | null
          endereco_fiscal: Json | null
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          name: string
          nome_fantasia: string | null
          organization_id: string | null
          plan: string
          razao_social: string | null
          regime_tributario:
            | Database["public"]["Enums"]["regime_tributario"]
            | null
          settings: NonNullable<Json>
          slug: string
          status: Database["public"]["Enums"]["tenant_status"]
          uf: string | null
          updated_at: string
          xbz_last_sync_at: string | null
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          cor_identificacao?: string | null
          created_at?: string
          default_currency?: string
          default_locale?: string
          empresa_codigo?: string | null
          endereco_fiscal?: Json | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          name: string
          nome_fantasia?: string | null
          organization_id?: string | null
          plan?: string
          razao_social?: string | null
          regime_tributario?:
            | Database["public"]["Enums"]["regime_tributario"]
            | null
          settings?: NonNullable<Json>
          slug: string
          status?: Database["public"]["Enums"]["tenant_status"]
          uf?: string | null
          updated_at?: string
          xbz_last_sync_at?: string | null
        }
        Update: {
          cnpj?: string | null
          cor_identificacao?: string | null
          created_at?: string
          default_currency?: string
          default_locale?: string
          empresa_codigo?: string | null
          endereco_fiscal?: Json | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          name?: string
          nome_fantasia?: string | null
          organization_id?: string | null
          plan?: string
          razao_social?: string | null
          regime_tributario?:
            | Database["public"]["Enums"]["regime_tributario"]
            | null
          settings?: NonNullable<Json>
          slug?: string
          status?: Database["public"]["Enums"]["tenant_status"]
          uf?: string | null
          updated_at?: string
          xbz_last_sync_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenants_default_currency_fkey"
            columns: ["default_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "tenants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      unspsc_codes: {
        Row: {
          code: string
          created_at: string
          level: number
          nome: string
          nome_en: string | null
          parent_code: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          level: number
          nome: string
          nome_en?: string | null
          parent_code?: string | null
          tenant_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          level?: number
          nome?: string
          nome_en?: string | null
          parent_code?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unspsc_codes_parent_code_fkey"
            columns: ["parent_code"]
            isOneToOne: false
            referencedRelation: "unspsc_codes"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "unspsc_codes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_filter_preferences: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          scope: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_organizations: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          organization_id: string | null
          role: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          organization_id?: string | null
          role?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          organization_id?: string | null
          role?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_organizations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_tenants: {
        Row: {
          is_default: boolean
          joined_at: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_default?: boolean
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        Update: {
          is_default?: boolean
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_tour_preferences: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          created_at: string
          id: string
          skipped: boolean | null
          skipped_at: string | null
          tour_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string
          id?: string
          skipped?: boolean | null
          skipped_at?: string | null
          tour_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string
          id?: string
          skipped?: boolean | null
          skipped_at?: string | null
          tour_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wal_rate_snapshots: {
        Row: {
          captured_at: string
          id: number
          stats_reset: string | null
          wal_bytes: number
          wal_fpi: number
          wal_records: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: number
          stats_reset?: string | null
          wal_bytes: number
          wal_fpi: number
          wal_records: number
        }
        Update: {
          captured_at?: string
          id?: number
          stats_reset?: string | null
          wal_bytes?: number
          wal_fpi?: number
          wal_records?: number
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string
          email: string | null
          expires_at: string
          id: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge: string
          created_at?: string
          email?: string | null
          expires_at: string
          id?: string
          type: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      webauthn_credentials: {
        Row: {
          aaguid: string | null
          counter: number
          created_at: string
          credential_id: string
          credential_name: string | null
          device_type: string | null
          id: string
          last_used_at: string | null
          public_key: string
          transports: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aaguid?: string | null
          counter?: number
          created_at?: string
          credential_id: string
          credential_name?: string | null
          device_type?: string | null
          id?: string
          last_used_at?: string | null
          public_key: string
          transports?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          aaguid?: string | null
          counter?: number
          created_at?: string
          credential_id?: string
          credential_name?: string | null
          device_type?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string
          transports?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          idempotency_key: string
          request_headers: Json | null
          response_payload: Json | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          idempotency_key: string
          request_headers?: Json | null
          response_payload?: Json | null
          source: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          idempotency_key?: string
          request_headers?: Json | null
          response_payload?: Json | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      workflow_approvals: {
        Row: {
          approver_id: string | null
          comment: string | null
          created_at: string
          decided_at: string | null
          id: string
          instance_id: string
          node_id: string
          role_required: Database["public"]["Enums"]["app_role"] | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approver_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          instance_id: string
          node_id: string
          role_required?: Database["public"]["Enums"]["app_role"] | null
          status?: string
          tenant_id: string
        }
        Update: {
          approver_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          instance_id?: string
          node_id?: string
          role_required?: Database["public"]["Enums"]["app_role"] | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_approvals_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "workflow_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_approvals_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "workflow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_approvals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_audit_log: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          instance_id: string | null
          new_state: Json | null
          old_state: Json | null
          task_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          instance_id?: string | null
          new_state?: Json | null
          old_state?: Json | null
          task_id?: string | null
          tenant_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          instance_id?: string | null
          new_state?: Json | null
          old_state?: Json | null
          task_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_audit_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "workflow_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_dlq: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          erro: string
          falhou_em: string
          id: string
          next_retry_at: string
          organization_id: string
          payload: NonNullable<Json>
          retry_count: number
          status: string
          tenant_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          erro?: string
          falhou_em?: string
          id?: string
          next_retry_at?: string
          organization_id: string
          payload?: NonNullable<Json>
          retry_count?: number
          status?: string
          tenant_id: string
          tipo: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          erro?: string
          falhou_em?: string
          id?: string
          next_retry_at?: string
          organization_id?: string
          payload?: NonNullable<Json>
          retry_count?: number
          status?: string
          tenant_id?: string
          tipo?: string
        }
        Relationships: []
      }
      workflow_edges: {
        Row: {
          condition_expression: string | null
          created_at: string
          id: string
          source_node_id: string
          target_node_id: string
          template_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          condition_expression?: string | null
          created_at?: string
          id?: string
          source_node_id: string
          target_node_id: string
          template_id: string
          tenant_id: string
        }
        Update: {
          condition_expression?: string | null
          created_at?: string
          id?: string
          source_node_id?: string
          target_node_id?: string
          template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_edges_source_node_id_fkey"
            columns: ["source_node_id"]
            isOneToOne: false
            referencedRelation: "workflow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_edges_target_node_id_fkey"
            columns: ["target_node_id"]
            isOneToOne: false
            referencedRelation: "workflow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_edges_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_edges_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_instances: {
        Row: {
          completed_at: string | null
          context: NonNullable<Json>
          current_node_id: string | null
          entity_id: string
          entity_type: string
          id: string
          started_at: string
          status: Database["public"]["Enums"]["workflow_status"]
          template_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          context?: NonNullable<Json>
          current_node_id?: string | null
          entity_id: string
          entity_type: string
          id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["workflow_status"]
          template_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          context?: NonNullable<Json>
          current_node_id?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["workflow_status"]
          template_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_instances_current_node_id_fkey"
            columns: ["current_node_id"]
            isOneToOne: false
            referencedRelation: "workflow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_instances_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_instances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_logs: {
        Row: {
          created_at: string
          details: Json | null
          event_type: string
          id: string
          instance_id: string
          message: string | null
          node_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          event_type: string
          id?: string
          instance_id: string
          message?: string | null
          node_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          event_type?: string
          id?: string
          instance_id?: string
          message?: string | null
          node_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_logs_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "workflow_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_logs_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "workflow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_nodes: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          label: string
          position_x: number
          position_y: number
          template_id: string
          tenant_id: string
          type: Database["public"]["Enums"]["workflow_node_type"]
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          label: string
          position_x?: number
          position_y?: number
          template_id: string
          tenant_id: string
          type: Database["public"]["Enums"]["workflow_node_type"]
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          label?: string
          position_x?: number
          position_y?: number
          template_id?: string
          tenant_id?: string
          type?: Database["public"]["Enums"]["workflow_node_type"]
        }
        Relationships: [
          {
            foreignKeyName: "workflow_nodes_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_nodes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_sod_rules: {
        Row: {
          created_at: string
          description: string | null
          id: string
          incompatible_roles: Database["public"]["Enums"]["app_role"][]
          is_active: boolean
          name: string
          severity: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          incompatible_roles: Database["public"]["Enums"]["app_role"][]
          is_active?: boolean
          name: string
          severity: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          incompatible_roles?: Database["public"]["Enums"]["app_role"][]
          is_active?: boolean
          name?: string
          severity?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_sod_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_templates: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          tenant_id: string
          trigger_type: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          tenant_id: string
          trigger_type: string
          updated_at?: string
          version?: number
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string
          trigger_type?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "workflow_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      xbz_api_cache: {
        Row: {
          body: string | null
          created_at: string
          error: string | null
          req_id: number
          status: number | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          error?: string | null
          req_id: number
          status?: number | null
        }
        Update: {
          body?: string | null
          created_at?: string
          error?: string | null
          req_id?: number
          status?: number | null
        }
        Relationships: []
      }
      xbz_carrinho_log: {
        Row: {
          action: string
          created_at: string
          error_message: string | null
          id: string
          payload: NonNullable<Json>
          response_status: number | null
          success: boolean
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          response_status?: number | null
          success?: boolean
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          response_status?: number | null
          success?: boolean
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      xbz_credentials: {
        Row: {
          api_token_enc: string | null
          cnpj: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          label: string | null
          last_error: string | null
          last_login_at: string | null
          last_login_ok: boolean | null
          permissions: NonNullable<Json>
          pessoa_id: number | null
          portal_password_enc: string | null
          portal_user_enc: string | null
          razao_social: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_token_enc?: string | null
          cnpj?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          last_error?: string | null
          last_login_at?: string | null
          last_login_ok?: boolean | null
          permissions?: NonNullable<Json>
          pessoa_id?: number | null
          portal_password_enc?: string | null
          portal_user_enc?: string | null
          razao_social?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          api_token_enc?: string | null
          cnpj?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          last_error?: string | null
          last_login_at?: string | null
          last_login_ok?: boolean | null
          permissions?: NonNullable<Json>
          pessoa_id?: number | null
          portal_password_enc?: string | null
          portal_user_enc?: string | null
          razao_social?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      xbz_pedido_status_history: {
        Row: {
          campo: string
          created_at: string
          detectado_em: string
          id: string
          pedido_numero: string
          tenant_id: string
          valor_anterior: string | null
          valor_novo: string | null
        }
        ComputedFields: never
        Insert: {
          campo: string
          created_at?: string
          detectado_em?: string
          id?: string
          pedido_numero: string
          tenant_id: string
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Update: {
          campo?: string
          created_at?: string
          detectado_em?: string
          id?: string
          pedido_numero?: string
          tenant_id?: string
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Relationships: []
      }
      xbz_pedidos: {
        Row: {
          created_at: string
          data_emissao: string | null
          data_pagamento: string | null
          data_status_lote_debito: string | null
          entrega_tipo_nome: string | null
          expedicao_agendamento_id: number | null
          id: string
          id_lote_debito_status: number | null
          id_status: number | null
          last_synced_at: string
          lote_debito_status_cliente: string | null
          lote_debito_status1_data: string | null
          lote_debito_status2_data: string | null
          lote_debito_status3_data: string | null
          nota_fiscal: string | null
          ordem_de_compra: string | null
          pago: boolean
          pedido_numero: string
          pessoa_id: number | null
          pessoa_razao_social: string | null
          produto_codigo_xbz: string | null
          produto_nome: string | null
          pronto_para_retirada: boolean | null
          quantidade: number | null
          raw: NonNullable<Json>
          status_data: string | null
          status_logistico: string | null
          status_retirada: number | null
          tenant_id: string
          transportadora_nome: string | null
          updated_at: string
          valor_impostos_taxas: number | null
          valor_produtos: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_emissao?: string | null
          data_pagamento?: string | null
          data_status_lote_debito?: string | null
          entrega_tipo_nome?: string | null
          expedicao_agendamento_id?: number | null
          id?: string
          id_lote_debito_status?: number | null
          id_status?: number | null
          last_synced_at?: string
          lote_debito_status_cliente?: string | null
          lote_debito_status1_data?: string | null
          lote_debito_status2_data?: string | null
          lote_debito_status3_data?: string | null
          nota_fiscal?: string | null
          ordem_de_compra?: string | null
          pago?: boolean
          pedido_numero: string
          pessoa_id?: number | null
          pessoa_razao_social?: string | null
          produto_codigo_xbz?: string | null
          produto_nome?: string | null
          pronto_para_retirada?: boolean | null
          quantidade?: number | null
          raw?: NonNullable<Json>
          status_data?: string | null
          status_logistico?: string | null
          status_retirada?: number | null
          tenant_id: string
          transportadora_nome?: string | null
          updated_at?: string
          valor_impostos_taxas?: number | null
          valor_produtos?: number | null
          valor_total?: number | null
        }
        Update: {
          created_at?: string
          data_emissao?: string | null
          data_pagamento?: string | null
          data_status_lote_debito?: string | null
          entrega_tipo_nome?: string | null
          expedicao_agendamento_id?: number | null
          id?: string
          id_lote_debito_status?: number | null
          id_status?: number | null
          last_synced_at?: string
          lote_debito_status_cliente?: string | null
          lote_debito_status1_data?: string | null
          lote_debito_status2_data?: string | null
          lote_debito_status3_data?: string | null
          nota_fiscal?: string | null
          ordem_de_compra?: string | null
          pago?: boolean
          pedido_numero?: string
          pessoa_id?: number | null
          pessoa_razao_social?: string | null
          produto_codigo_xbz?: string | null
          produto_nome?: string | null
          pronto_para_retirada?: boolean | null
          quantidade?: number | null
          raw?: NonNullable<Json>
          status_data?: string | null
          status_logistico?: string | null
          status_retirada?: number | null
          tenant_id?: string
          transportadora_nome?: string | null
          updated_at?: string
          valor_impostos_taxas?: number | null
          valor_produtos?: number | null
          valor_total?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      evento_fila_motivos: {
        Row: {
          destino: string | null
          mais_antiga: string | null
          motivo: string | null
          quantidade: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_fila_saude: {
        Row: {
          ativo: boolean | null
          com_erro: number | null
          destino: string | null
          idade_minutos: number | null
          mortos: number | null
          pendentes: number | null
          sem_destino: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_inbox_sem_tratador: {
        Row: {
          mais_antigo: string | null
          mais_recente: string | null
          origem: string | null
          quantidade: number | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_rota_entrada: {
        Row: {
          origem: string | null
          testes_recebidos: number | null
          ultimo_teste_recebido_em: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_rota_saude: {
        Row: {
          ativo: boolean | null
          destino: string | null
          situacao: string | null
          ultima_entrega_real_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_entregue_em: string | null
          ultimo_teste_erro: string | null
          ultimo_teste_status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      mv_dashboard_kpis: {
        Row: {
          dia: string | null
          fornecedores_unicos: number | null
          pedidos_cancelados: number | null
          pedidos_entregues: number | null
          tenant_id: string | null
          ticket_medio: number | null
          total_pedidos: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pedidos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      prazo_aceite_por_fornecedor: {
        Row: {
          aceite_maximo_horas: number | null
          aceite_mediano_horas: number | null
          aceite_medio_horas: number | null
          aceite_minimo_horas: number | null
          amostras: number | null
          fornecedor_id: string | null
          fornecedor_nome: string | null
          primeiro_aceite_em: string | null
          tenant_id: string | null
          ultimo_aceite_em: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_compliance_summary: {
        Row: {
          avaliacao: number | null
          avg_quality_score: number | null
          bonus_count: number | null
          fornecedor_id: string | null
          penalty_count: number | null
          razao_social: string | null
          status: string | null
          total_bonus_value: number | null
          total_penalty_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      tarefa_inbox_sem_tratador: {
        Row: {
          mais_antigo: string | null
          mais_recente: string | null
          origem: string | null
          quantidade: number | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_fornecedores_ativos: {
        Row: {
          avaliacao: number | null
          cep: string | null
          cidade: string | null
          cnpj: string | null
          codigo: string | null
          email: string | null
          endereco: string | null
          estado: string | null
          id: string | null
          nome_fantasia: string | null
          organization_id: string | null
          origem: string | null
          prazo_medio_entrega: number | null
          razao_social: string | null
          segmento: string | null
          singu_company_id: string | null
          singu_sincronizado_em: string | null
          telefone: string | null
          tenant_id: string | null
          tipo: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          avaliacao?: number | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string | null
          nome_fantasia?: string | null
          organization_id?: string | null
          origem?: string | null
          prazo_medio_entrega?: number | null
          razao_social?: string | null
          segmento?: string | null
          singu_company_id?: string | null
          singu_sincronizado_em?: string | null
          telefone?: string | null
          tenant_id?: string | null
          tipo?: string | null
          website?: string | null
        }
        Update: {
          avaliacao?: number | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string | null
          nome_fantasia?: string | null
          organization_id?: string | null
          origem?: string | null
          prazo_medio_entrega?: number | null
          razao_social?: string | null
          segmento?: string | null
          singu_company_id?: string | null
          singu_sincronizado_em?: string | null
          telefone?: string | null
          tenant_id?: string | null
          tipo?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      v_produtos_ativos: {
        Row: {
          ativo: boolean | null
          categoria_id: string | null
          categoria_nome: string | null
          codigo: string | null
          codigo_cnae: string | null
          codigo_ncm: string | null
          codigo_unspsc: string | null
          created_at: string | null
          descricao: string | null
          estoque_minimo: number | null
          fornecedor_preferencial_id: string | null
          gifts_product_id: string | null
          gifts_sincronizado_em: string | null
          id: string | null
          imagem_url: string | null
          nome: string | null
          organization_id: string | null
          origem: string | null
          preco_medio: number | null
          preco_referencia: number | null
          tags: string[] | null
          ultimo_preco: number | null
          unidade: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_summary"
            referencedColumns: ["fornecedor_id"]
          },
          {
            foreignKeyName: "produtos_fornecedor_preferencial_id_fkey"
            columns: ["fornecedor_preferencial_id"]
            isOneToOne: false
            referencedRelation: "v_fornecedores_ativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      v_system_health_overview: {
        Row: {
          alert_type: string | null
          last_1h: number | null
          last_24h: number | null
          most_recent: string | null
          oldest_open: string | null
          severity: string | null
          total_open: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_chaves_sem_dono: {
        Row: {
          coluna: string | null
          dono: string | null
          entidade: string | null
          pct_sem_chave: number | null
          sem_chave: number | null
          tabela: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _invoke_edge_function: { Args: { _name: string }; Returns: number }
      _invoke_sincronizar_produtos_gifts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      _invoke_sincronizar_singu: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      _invoke_spot_sync: { Args: { _action: string }; Returns: number }
      _invoke_xbz_sync: { Args: Record<PropertyKey, never>; Returns: number }
      aceitas_sem_aprovacao: { Args: { p_pedido_id: string }; Returns: number }
      acesso_auditar: {
        Args: {
          p_acao: string
          p_antes?: Json
          p_colaborador_id?: string
          p_depois?: Json
          p_entidade: string
          p_entidade_id: string
          p_origem?: string
          p_tenant_id?: string
        }
        Returns: number
      }
      acesso_chefe_id: { Args: { p_time_id: string }; Returns: string }
      acesso_colegas_do_time: {
        Args: Record<PropertyKey, never>
        Returns: {
          cargo_id: string
          colaborador_id: string
          departamento_id: string
          email: string
        }[]
      }
      acesso_meu_colaborador_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      acesso_meu_time_id: { Args: Record<PropertyKey, never>; Returns: string }
      acesso_meus_papeis: {
        Args: { p_sistema?: string }
        Returns: {
          origem: string
          papel: string
          sistema: string
        }[]
      }
      acesso_minha_conta_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      acesso_pode: {
        Args: {
          p_acao: string
          p_alvo?: string
          p_entidade: string
          p_escopo?: string
          p_sistema?: string
          p_time?: string
        }
        Returns: boolean
      }
      acesso_tem_papel: {
        Args: { p_papel: string; p_sistema?: string }
        Returns: boolean
      }
      admin_fila_eventos_reenfileirar: {
        Args: { p_destino: string; p_evento_id: string }
        Returns: Json
      }
      admin_fila_eventos_saude: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          com_erro: number
          destino: string
          idade_minutos: number
          mortos: number
          pendentes: number
          sem_destino: number
        }[]
      }
      admin_fila_eventos_travadas: {
        Args: { p_limite?: number }
        Returns: {
          destino: string
          evento_id: string
          ocorrido_em: string
          origem: string
          proxima_tentativa_em: string
          status: string
          tentativas: number
          tipo: string
          ultimo_erro: string
        }[]
      }
      admin_outbox_reenfileirar: { Args: { p_id: string }; Returns: Json }
      admin_scan_runs_sla_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_minutes: number
          health: string
          last_run_at: string
          last_status: string
          scan_name: string
          sla_minutes: number
        }[]
      }
      alcada_destino_por_papel:
        | {
            Args: { p_papel: Database["public"]["Enums"]["app_role"] }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.alcada_destino_por_papel(p_papel => text), public.alcada_destino_por_papel(p_papel => app_role). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { p_papel: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.alcada_destino_por_papel(p_papel => text), public.alcada_destino_por_papel(p_papel => app_role). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      alcada_deve_subir: {
        Args: {
          p_aprovador?: string
          p_prazo_limite: string
          p_rule_id: string
        }
        Returns: string
      }
      alcada_papel_da_faixa: {
        Args: { p_max: number; p_min: number }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      alcada_papel_do_destino: {
        Args: { p_max: number; p_min: number }
        Returns: string
      }
      alert_subscribers_for: {
        Args: { _alert_type: string; _severity: string }
        Returns: {
          channel: string
          email: string
          slack_webhook_url: string
          subscription_id: string
          user_id: string
          webhook_secret: string
          webhook_url: string
        }[]
      }
      alerts_mttr_by_type: {
        Args: { days?: number }
        Returns: {
          alert_type: string
          avg_minutes: number
          max_minutes: number
          p50_minutes: number
          p95_minutes: number
          resolved_count: number
          severity: string
        }[]
      }
      alerts_noisy_scanners: {
        Args: { days?: number }
        Returns: {
          alert_type: string
          distinct_severities: number
          first_seen: string
          last_seen: string
          total: number
          unresolved: number
        }[]
      }
      alerts_severity_timeseries: {
        Args: { days?: number }
        Returns: {
          cnt: number
          day: string
          severity: string
        }[]
      }
      anexar_arquivo_comprovante: {
        Args: {
          p_bytes: number
          p_caminho: string
          p_comprovante_id: string
          p_mime: string
          p_sha256: string
        }
        Returns: Json
      }
      aplicar_espelho_gifts_produtos: {
        Args: {
          p_ids_catalogo?: Json
          p_inativar_ausentes?: boolean
          p_lote: Json
          p_organization_id: string
          p_tecnicas?: Json
        }
        Returns: Json
      }
      aplicar_espelho_singu_fornecedores: {
        Args: {
          p_inativar_ausentes?: boolean
          p_lote: Json
          p_organization_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      apply_lgpd_retention: { Args: Record<PropertyKey, never>; Returns: Json }
      aprovador_pode_decidir_etapa: {
        Args: {
          p_aprovador_efetivo_id: string
          p_aprovador_id: string
          p_etapa: number
          p_status: string
          p_uid: string
          p_workflow_id: string
        }
        Returns: boolean
      }
      assinar_documento: {
        Args: {
          p_content_sha256: string
          p_ip?: string
          p_request_id: string
          p_signature_png: string
          p_signer_name?: string
          p_user_agent?: string
        }
        Returns: string
      }
      audit_log_conteudo_canonico: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["audit_logs"]["Row"],
            Database["public"]["Tables"]["audit_logs"]["ComputedFields"]
          >
        }
        Returns: string
      }
      audit_rls_policies: {
        Args: Record<PropertyKey, never>
        Returns: {
          check_expression: string
          cmd: string
          policyname: string
          roles: string[]
          tablename: string
          using_expression: string
        }[]
      }
      autorizar_coleta_pedido: {
        Args: {
          p_disponivel_a_partir_de?: string
          p_pedido_id: string
          p_peso_kg: number
          p_tipo_coleta: string
          p_tipo_compra: string
          p_volumes: number
        }
        Returns: Json
      }
      calculate_supplier_qualification_score: {
        Args: { p_fornecedor_id: string }
        Returns: number
      }
      catalogo_produtos_resumo: {
        Args: { p_organization_id: string }
        Returns: {
          ativos: number
          com_referencia: number
          do_gifts: number
          espelho_mais_antigo: string
          espelho_mais_recente: string
          preco_medio: number
          total: number
        }[]
      }
      chaves_mestras_aplicar: {
        Args: Record<PropertyKey, never>
        Returns: {
          acao: string
          coluna: string
          tabela: string
        }[]
      }
      chaves_sem_dono: {
        Args: Record<PropertyKey, never>
        Returns: {
          coluna: string
          dono: string
          entidade: string
          sem_chave: number
          tabela: string
          total: number
        }[]
      }
      check_budget_availability: {
        Args: { p_cost_center_id: string; p_data?: string; p_valor: number }
        Returns: Json
      }
      check_login_access: { Args: { _country_code?: string }; Returns: Json }
      check_rate_limit: {
        Args: {
          _endpoint: string
          _identifier: string
          _max_requests?: number
          _window_seconds?: number
        }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
      check_secret_rotation_due: {
        Args: Record<PropertyKey, never>
        Returns: {
          notified_count: number
        }[]
      }
      check_workflow_sod: {
        Args: {
          p_approver_id: string
          p_entity_id: string
          p_instance_id: string
        }
        Returns: boolean
      }
      claim_alerts_batch: {
        Args: { p_batch_size?: number }
        Returns: {
          alert_type: string
          created_at: string | null
          description: string | null
          dispatch_error: string | null
          dispatch_lease_until: string | null
          dispatch_status: string | null
          dispatched_at: string | null
          id: string
          message: string | null
          metadata: Json | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string | null
          tenant_id: string | null
          title: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "system_alerts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_outbox_batch: {
        Args: { p_batch_size?: number }
        Returns: {
          created_at: string
          created_by: string | null
          delivered_at: string | null
          endpoint: string
          headers: Json | null
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          retries: number
          status: string
          target: string
          tenant_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "integration_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_deadlock_snapshots: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_challenges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_password_resets: {
        Args: Record<PropertyKey, never>
        Returns: {
          deleted_count: number
        }[]
      }
      cleanup_old_geo_access_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_integration_outbox: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_login_attempts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_query_telemetry: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_security_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_spot_sync_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_system_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_telemetry_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_temp_file_snapshots: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_wal_rate_snapshots: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_webhook_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      clear_login_lockout: { Args: { _email: string }; Returns: undefined }
      compra_fechar: {
        Args: {
          p_motivo: string
          p_motivo_do_aviso: string
          p_pedido_id: string
        }
        Returns: Json
      }
      compra_guardar_retrato: {
        Args: { p_pedido_id: string }
        Returns: undefined
      }
      compra_recalcular: {
        Args: { p_em_curso?: string; p_pedido_id: string }
        Returns: number
      }
      count_legacy_storage_urls: {
        Args: Record<PropertyKey, never>
        Returns: {
          bucket: string
          column_name: string
          legacy_count: number
          migrated_count: number
          table_name: string
          total_with_url: number
        }[]
      }
      criar_funcao_trava_acl: {
        Args: { p_papeis?: string[]; p_regprocedure: string }
        Returns: undefined
      }
      cron_intervalo_minutos: { Args: { p_schedule: string }; Returns: number }
      cron_watchdog: { Args: Record<PropertyKey, never>; Returns: undefined }
      current_tenant_id: { Args: Record<PropertyKey, never>; Returns: string }
      dados_da_compra: { Args: { p_pedido_id: string }; Returns: Json }
      descontos_da_compra: {
        Args: { p_pedido_id: string }
        Returns: {
          aprovadas_no_lote: number
          certo: boolean
          efetivo: number
          ligada: boolean
          lote: string
          minimo: number
          ocorrencia: string
          pecas: number
          tipo: string
        }[]
      }
      edge_sync_check_respostas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      encerrar_compra: {
        Args: { p_motivo: string; p_pedido_id: string }
        Returns: Json
      }
      evento_inbox_processar: {
        Args: { p_evento_id: string; p_processar?: string }
        Returns: Json
      }
      eventos_cron_valido: { Args: { p_token: string }; Returns: boolean }
      eventos_despachante_autorizado: {
        Args: { p_token: string }
        Returns: boolean
      }
      eventos_destino_ativar: {
        Args: { p_ativo: boolean; p_nome: string }
        Returns: boolean
      }
      eventos_destino_salvar: {
        Args: {
          p_ativo?: boolean
          p_max_tentativas?: number
          p_nome: string
          p_segredo_env: string
          p_tipos: string[]
          p_url: string
        }
        Returns: string
      }
      eventos_finalizar: {
        Args: {
          p_destino: string
          p_erro?: string
          p_evento_id: string
          p_ok: boolean
        }
        Returns: string
      }
      eventos_publicar: {
        Args: {
          p_chave_unica?: string
          p_dados?: Json
          p_ids?: Json
          p_origem: string
          p_tipo: string
          p_versao?: number
        }
        Returns: string
      }
      eventos_receber: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
          p_processar?: string
          p_tipo: string
        }
        Returns: boolean
      }
      eventos_reenfileirar: {
        Args: { p_destino?: string; p_evento_id: string }
        Returns: number
      }
      eventos_reenviar_janela: {
        Args: { p_ate: string; p_de: string; p_destino: string }
        Returns: number
      }
      eventos_reprocessar_entrada: {
        Args: { p_evento_id: string }
        Returns: boolean
      }
      eventos_reprocessar_sem_tratador: {
        Args: { p_desde?: string; p_limite?: number; p_tipo?: string }
        Returns: number
      }
      eventos_republicar_sem_destino: {
        Args: { p_limite?: number; p_tipo?: string }
        Returns: number
      }
      eventos_reservar_lote: { Args: { p_limite?: number }; Returns: Json }
      eventos_rota_testar: {
        Args: { p_destino?: string; p_origem: string }
        Returns: Json
      }
      eventos_segredo_destino: { Args: { p_nome: string }; Returns: string }
      expirar_solicitacoes_assinatura: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fechar_ocorrencia_fornecedor: {
        Args: {
          p_desfecho?: string
          p_ja_reprovadas?: boolean
          p_ocorrencia_id: string
          p_resolucao?: string
          p_valor_abatimento?: number
        }
        Returns: Json
      }
      find_approval_rule: {
        Args: { p_categoria_id?: string; p_valor: number }
        Returns: string
      }
      fx_convert: {
        Args: { _amount: number; _date?: string; _from: string; _to: string }
        Returns: number
      }
      generate_sequential_number: {
        Args: { prefix: string; table_name: string }
        Returns: string
      }
      get_compras_dashboard_metrics: {
        Args: {
          p_category_id?: string
          p_empresa_ids?: string[]
          p_organization_id: string
          p_period?: string
          p_supplier_id?: string
        }
        Returns: Json
      }
      get_compras_sla_metrics: {
        Args: {
          p_category_id?: string
          p_empresa_ids?: string[]
          p_organization_id: string
          p_period?: string
          p_supplier_id?: string
        }
        Returns: Json
      }
      get_cost_center_performance_report:
        | {
            Args: Record<PropertyKey, never>
            Returns: {
              alerts_count: number
              available_balance: number
              cost_center_code: string
              cost_center_id: string
              cost_center_name: string
              total_budget: number
              total_committed: number
              total_used: number
              usage_percentage: number
            }[]
          }
        | {
            Args: { p_organization_id: string }
            Returns: {
              alerts_count: number
              available_balance: number
              cost_center_code: string
              cost_center_id: string
              cost_center_name: string
              total_budget: number
              total_committed: number
              total_used: number
              usage_percentage: number
            }[]
          }
      get_dashboard_kpis: {
        Args: { _from?: string; _to?: string }
        Returns: {
          dia: string | null
          fornecedores_unicos: number | null
          pedidos_cancelados: number | null
          pedidos_entregues: number | null
          tenant_id: string | null
          ticket_medio: number | null
          total_pedidos: number | null
          valor_total: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "mv_dashboard_kpis"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_db_health_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_effective_approver: {
        Args: {
          p_approver_id: string
          p_categoria_id?: string
          p_valor?: number
        }
        Returns: {
          approver_id: string
          delegation_id: string
        }[]
      }
      get_email_lockout_status: { Args: { _email: string }; Returns: Json }
      get_fornecedores_kpis: {
        Args: { p_empresa_ids?: string[]; p_organization_id: string }
        Returns: Json
      }
      get_my_organization: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_permissions: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          module: string
        }[]
      }
      get_pagamentos_kpis: {
        Args: { p_empresa_ids?: string[]; p_organization_id: string }
        Returns: Json
      }
      get_pedidos_kpis: {
        Args: { p_empresa_ids?: string[]; p_organization_id: string }
        Returns: Json
      }
      get_solicitacoes_compradores: {
        Args: { p_ids: string[] }
        Returns: {
          comprador_id: string
          comprador_nome: string
          solicitacao_id: string
          tenant_id: string
        }[]
      }
      get_solicitacoes_kpis: {
        Args: { p_empresa_ids?: string[]; p_organization_id: string }
        Returns: Json
      }
      get_user_grupo_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      homologar_fornecedor: {
        Args: {
          p_desfecho: string
          p_fornecedor_id: string
          p_observacao?: string
          p_provisorio_expira_em?: string
          p_provisorio_limite?: number
        }
        Returns: Json
      }
      hook_password_verification_attempt: {
        Args: { event: Json }
        Returns: Json
      }
      is_account_locked: { Args: { _email: string }; Returns: Json }
      is_ip_blocked: { Args: { _ip_address: string }; Returns: boolean }
      is_ip_whitelisted: { Args: { _ip_address: string }; Returns: boolean }
      is_valid_cnpj: { Args: { _cnpj: string }; Returns: boolean }
      ler_segredos_gifts: { Args: Record<PropertyKey, never>; Returns: Json }
      ler_segredos_singu: { Args: Record<PropertyKey, never>; Returns: Json }
      linhas_da_compra: { Args: { p_pedido_id: string }; Returns: Json }
      log_audit_event: {
        Args: {
          p_action: string
          p_entity_description?: string
          p_entity_id?: string
          p_metadata?: Json
          p_module: string
          p_new_data?: Json
          p_old_data?: Json
        }
        Returns: string
      }
      log_login_attempt: {
        Args: {
          _email: string
          _failure_reason?: string
          _ip_address: string
          _success: boolean
          _user_agent: string
        }
        Returns: string
      }
      log_security_event: {
        Args: {
          _event_description: string
          _event_type: string
          _ip_address?: string
          _metadata?: Json
          _severity?: string
          _user_agent?: string
          _user_id: string
        }
        Returns: string
      }
      maintain_monthly_partitions: {
        Args: {
          p_ahead_months?: number
          p_parent_table: string
          p_retain_months?: number
        }
        Returns: Json
      }
      marcar_comprovante_enviado: {
        Args: { p_comprovante_id: string }
        Returns: Json
      }
      mask_sensitive_data: { Args: { data: Json }; Returns: Json }
      normalize_phone_br: { Args: { _raw: string }; Returns: string }
      numero_do_aviso: { Args: { p_texto: string }; Returns: number }
      ocorrencia_hora_da_resolucao: {
        Args: {
          p_oc: Omit<
            Database["public"]["Tables"]["pedido_ocorrencias"]["Row"],
            Database["public"]["Tables"]["pedido_ocorrencias"]["ComputedFields"]
          >
        }
        Returns: string
      }
      ocorrencia_publicar_resolvida: {
        Args: { p_ocorrencia_id: string; p_sempre_com_valor: boolean }
        Returns: undefined
      }
      ocorrencia_resolucao_atual: {
        Args: {
          p_oc: Omit<
            Database["public"]["Tables"]["pedido_ocorrencias"]["Row"],
            Database["public"]["Tables"]["pedido_ocorrencias"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      ocorrencias_abertas_do_pedido: {
        Args: { p_pedido_id: string }
        Returns: number
      }
      orcamento_saldo_do_razao: {
        Args: { p_ano: number; p_cc: string; p_mes: number }
        Returns: Record<string, unknown>
      }
      orcamento_sincronizar: {
        Args: { p_id: string; p_tipo: string }
        Returns: undefined
      }
      pecas_devolvidas: { Args: { p_pedido_id: string }; Returns: number }
      pedido_de_cotacao_fechar_tarefa: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["pedidos_de_cotacao"]["Row"],
            Database["public"]["Tables"]["pedidos_de_cotacao"]["ComputedFields"]
          >
          p_desfecho: string
        }
        Returns: undefined
      }
      perfil_no_meu_grupo: {
        Args: { _org_id: string; _tenant_id: string }
        Returns: boolean
      }
      pg_activity_watchdog: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      portal_convite: { Args: { p_invitation_id: string }; Returns: Json }
      portal_convites: { Args: Record<PropertyKey, never>; Returns: Json }
      portal_enviar_proposta: {
        Args: {
          p_invitation_id: string
          p_itens: Json
          p_observacoes: string
          p_respostas: Json
          p_termos: boolean
        }
        Returns: Json
      }
      portal_recusar: {
        Args: { p_invitation_id: string; p_motivo: string }
        Returns: Json
      }
      prazo_reclamacao: {
        Args: {
          p_data_marco: string
          p_data_ocorrencia: string
          p_fornecedor_id: string
        }
        Returns: {
          data_limite: string
          situacao_prazo: string
        }[]
      }
      promo_tarefas_agenda_saude: {
        Args: Record<PropertyKey, never>
        Returns: {
          agendado: boolean
          ativo: boolean
          nome: string
          ultima_execucao: string
          ultimo_status: string
        }[]
      }
      quantidade_a_comprar: {
        Args: {
          p_grupo_material: string
          p_grupo_producao?: string
          p_quantidade: number
          p_tem_gravacao?: boolean
        }
        Returns: number
      }
      quantidade_da_compra: { Args: { p_pedido_id: string }; Returns: number }
      recalculate_department_budgets: {
        Args: { p_cost_center_id?: string }
        Returns: number
      }
      recalculate_saldo_comprometido: {
        Args: { p_fornecedor_id: string }
        Returns: number
      }
      record_failed_login: { Args: { _email: string }; Returns: Json }
      refresh_mv_dashboard_kpis: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_alerta_pagamento_xbz: {
        Args: {
          p_data_pagamento?: string
          p_id_lote_status?: number
          p_lote_status_cliente?: string
          p_pedido_numero: string
          p_tenant_id: string
          p_valor_total?: number
        }
        Returns: string
      }
      registrar_cotacao_cancelada: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      registrar_cotacao_solicitada: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      registrar_falha_arquivo_comprovante: {
        Args: { p_comprovante_id: string; p_erro: string }
        Returns: undefined
      }
      registrar_ocorrencia_aberta: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      registrar_pagamento_efetuado: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      registrar_pedido_pagamento: {
        Args: {
          p_banco_pagador: string
          p_cost_center_id: string
          p_forma_pagamento: string
          p_parcelas: Json
          p_pedido_id: string
          p_prioridade: string
          p_solicitante: string
        }
        Returns: Json
      }
      registrar_prazo_prometido: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      registrar_triagem_ok: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
        }
        Returns: Json
      }
      resolve_alert: {
        Args: { _alert_id: string; _note?: string }
        Returns: {
          alert_type: string
          created_at: string | null
          description: string | null
          dispatch_error: string | null
          dispatch_lease_until: string | null
          dispatch_status: string | null
          dispatched_at: string | null
          id: string
          message: string | null
          metadata: Json | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string | null
          tenant_id: string | null
          title: string | null
        }
        SetofOptions: {
          from: "*"
          to: "system_alerts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_stale_system_error_alerts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      responder_pedido_de_cotacao: {
        Args: { p_pedido_id: string; p_resposta: Json }
        Returns: Json
      }
      run_all_health_scans: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      saldo_do_fabricado_atualizar: {
        Args: { p_aprovar: boolean; p_pedido_id: string }
        Returns: number
      }
      saldo_retido_por: { Args: { p_pedido_id: string }; Returns: string }
      saldo_retido_tarefa: { Args: { p_pedido_id: string }; Returns: undefined }
      scan_autovacuum_starvation: {
        Args: {
          crit_dead_pct?: number
          min_rows?: number
          stale_hours?: number
          warn_dead_pct?: number
        }
        Returns: {
          dead_pct: number
          last_vacuum_hours: number
          n_dead_tup: number
          n_live_tup: number
          schemaname: string
          severity: string
          tablename: string
        }[]
      }
      scan_cache_hit_ratio: {
        Args: { min_ratio?: number; min_reads?: number }
        Returns: {
          alert_id: string
          heap_ratio: number
          idx_ratio: number
          severity: string
          table_name: string
        }[]
      }
      scan_connection_saturation: {
        Args: { crit_pct?: number; warn_pct?: number }
        Returns: {
          by_state: Json
          max_connections: number
          severity: string
          top_apps: Json
          total_connections: number
          usage_pct: number
        }[]
      }
      scan_deadlocks_and_conflicts: {
        Args: {
          crit_deadlocks_per_hour?: number
          warn_conflicts_per_hour?: number
          warn_deadlocks_per_hour?: number
        }
        Returns: {
          details: Json
          metric: string
          severity: string
          value: number
        }[]
      }
      scan_fk_orfaos_listar: {
        Args: Record<PropertyKey, never>
        Returns: {
          colunas: string
          constraint_name: string
          orfaos: number
          pai: string
          tabela: string
          validada: boolean
        }[]
      }
      scan_fk_without_cascade: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      scan_fk_without_cascade_listar: {
        Args: Record<PropertyKey, never>
        Returns: {
          child_table: string
          coluna: string
          coluna_obrigatoria: boolean
          constraint_name: string
          delete_action: string
          parent: string
          severity: string
          suggested_sql: string
          update_action: string
        }[]
      }
      scan_idle_in_transaction: {
        Args: Record<PropertyKey, never>
        Returns: {
          aborted: boolean
          idle_seconds: number
          pid: number
          severity: string
        }[]
      }
      scan_invalid_and_duplicate_indexes: {
        Args: Record<PropertyKey, never>
        Returns: {
          finding_type: string
          index_name: string
          index_size: string
          severity: string
          table_name: string
        }[]
      }
      scan_lock_waits: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_pid: number
          blocked_query: string
          blocker_pid: number
          blocker_query: string
          lock_type: string
          severity: string
          wait_seconds: number
        }[]
      }
      scan_long_running_transactions: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_name: string
          duration_seconds: number
          pid: number
          query_snippet: string
          severity: string
          state: string
          usename: string
          wait_event: string
        }[]
      }
      scan_pagamento_xbz_pendente: {
        Args: Record<PropertyKey, never>
        Returns: {
          dias_pendente: number
          pago_em: string
          pedido_numero: string
        }[]
      }
      scan_partition_candidates: {
        Args: { min_size_gb?: number }
        Returns: {
          row_estimate: number
          size_gb: number
          suggested_action: string
          table_name: string
          time_column: string
        }[]
      }
      scan_replication_slots: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_active: boolean
          severity: string
          slot_name: string
          slot_type: string
          wal_lag_bytes: number
          xmin_age: number
        }[]
      }
      scan_scan_runs_sla: { Args: Record<PropertyKey, never>; Returns: Json }
      scan_schema_hygiene: {
        Args: Record<PropertyKey, never>
        Returns: {
          issue: string
          severity: string
          table_name: string
        }[]
      }
      scan_security_definer_drift: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      scan_sequence_exhaustion: {
        Args: Record<PropertyKey, never>
        Returns: {
          data_type: string
          last_value: number
          max_value: number
          owned_by: string
          pct_used: number
          sequence_name: string
          severity: string
        }[]
      }
      scan_slow_query_hotspots: {
        Args: Record<PropertyKey, never>
        Returns: {
          calls: number
          mean_ms: number
          queryid: number
          severity: string
        }[]
      }
      scan_stale_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          alert_type: string
          oldest_hours: number
          severity: string
          stale_count: number
        }[]
      }
      scan_stale_statistics: {
        Args: { min_mod_pct?: number; stale_days?: number }
        Returns: {
          alert_id: string
          reason: string
          severity: string
          table_name: string
        }[]
      }
      scan_table_growth: { Args: Record<PropertyKey, never>; Returns: Json }
      scan_tables_without_pk: {
        Args: { allowlist?: string[]; min_rows_critical?: number }
        Returns: {
          estimated_rows: number
          finding: string
          in_publication: boolean
          replica_identity: string
          severity: string
          table_name: string
        }[]
      }
      scan_temp_files_spill: {
        Args: Record<PropertyKey, never>
        Returns: {
          datname: string
          delta_bytes: number
          delta_files: number
          severity: string
        }[]
      }
      scan_toast_bloat: {
        Args: {
          crit_ratio?: number
          crit_toast_mb?: number
          min_toast_mb?: number
          warn_ratio?: number
        }
        Returns: {
          heap_mb: number
          severity: string
          tablename: string
          toast_mb: number
          toast_ratio: number
        }[]
      }
      scan_unindexed_foreign_keys: {
        Args: Record<PropertyKey, never>
        Returns: {
          child_rows: number
          child_table: string
          fk_columns: string
          fk_name: string
          parent_table: string
          severity: string
        }[]
      }
      scan_unused_indexes: { Args: Record<PropertyKey, never>; Returns: Json }
      scan_xid_wraparound: {
        Args: Record<PropertyKey, never>
        Returns: {
          mxid_age: number
          object_name: string
          pct_to_wraparound: number
          scope: string
          severity: string
          xid_age: number
        }[]
      }
      selecionar_cotacao_vencedora: {
        Args: { p_cotacao_id: string; p_justificativa?: string }
        Returns: number
      }
      set_savings_goal: {
        Args: {
          p_alerta_percentual: number
          p_meta_mensal: number
          p_tenant_id: string
        }
        Returns: Json
      }
      simulate_scan_sla_loop: {
        Args: { p_scenarios?: number; p_seed?: number }
        Returns: Json
      }
      situacao_da_compra: { Args: { p_pedido_id: string }; Returns: Json }
      sla_minutos_do_job: { Args: { p_jobname: string }; Returns: number }
      solicitacao_anexos: {
        Args: { p_solicitacao_id: string }
        Returns: {
          caminho: string
          enviado_em: string
          nome: string
          tamanho_bytes: number
        }[]
      }
      solicitacao_retem_orcamento: {
        Args: { p_solicitacao_id: string; p_status: string }
        Returns: boolean
      }
      solicitar_pagamento_pedido: {
        Args: {
          p_banco_pagador?: string
          p_cost_center_id?: string
          p_forma_pagamento?: string
          p_parcelas: Json
          p_pedido_id: string
          p_prioridade?: string
        }
        Returns: Json
      }
      somente_digitos: { Args: { p_valor: string }; Returns: string }
      supply_autorizar_coleta: {
        Args: {
          p_autorizada_em?: string
          p_disponivel_a_partir_de?: string
          p_pedido_id: string
          p_peso_kg?: number
          p_tipo_coleta?: string
          p_volumes?: number
        }
        Returns: Json
      }
      supply_processar_evento_tarefas: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_origem: string
          p_tipo: string
        }
        Returns: Json
      }
      tarefas_abrir_papel_vago: {
        Args: {
          p_escopo: string
          p_evento_id: string
          p_papel: string
          p_sistema: string
          p_sistema_papel: string
          p_time_id: string
        }
        Returns: string
      }
      tarefas_ajustar_para_janela: {
        Args: {
          p_abre?: string
          p_fecha?: string
          p_feriados?: string[]
          p_fuso?: string
          p_instante: string
        }
        Returns: string
      }
      tarefas_andar_dias_uteis: {
        Args: {
          p_dia: string
          p_feriados: string[]
          p_n: number
          p_sentido: number
        }
        Returns: string
      }
      tarefas_api_atualizar: {
        Args: {
          p_autor_id: string
          p_patch: Json
          p_tarefa_id: string
          p_versao: number
        }
        Returns: Json
      }
      tarefas_api_listar: {
        Args: { p_desde_seq?: number; p_responsavel_id: string }
        Returns: Json
      }
      tarefas_aplicar_acesso: {
        Args: { p_dados: Json; p_evento_id: string; p_tipo: string }
        Returns: Json
      }
      tarefas_aplicar_carteira: {
        Args: { p_dados: Json; p_evento_id: string }
        Returns: Json
      }
      tarefas_aplicar_colaborador: {
        Args: { p_dados: Json; p_tipo: string }
        Returns: Json
      }
      tarefas_aplicar_ferias: {
        Args: { p_dados: Json; p_tipo: string }
        Returns: Json
      }
      tarefas_avaliar_condicao: {
        Args: { p_condicao: Json; p_dados: Json }
        Returns: boolean
      }
      tarefas_avaliar_folha: {
        Args: { c: Json; p_dados: Json }
        Returns: boolean
      }
      tarefas_condicao_data: { Args: { p_valor: Json }; Returns: string }
      tarefas_condicao_valida: {
        Args: { p_cond: Json; p_nivel?: number }
        Returns: boolean
      }
      tarefas_config: {
        Args: { p_chave: string; p_padrao: Json }
        Returns: Json
      }
      tarefas_cronometro: {
        Args: { p_acao: string; p_minutos?: number; p_tarefa_id: string }
        Returns: Json
      }
      tarefas_dados_por_item: {
        Args: { p_dados: Json; p_para_cada: string }
        Returns: Json[]
      }
      tarefas_dia_util: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: boolean
      }
      tarefas_dias_uteis_entre: {
        Args: { p_a: string; p_b: string; p_feriados: string[] }
        Returns: number
      }
      tarefas_disponivel: {
        Args: { p_colaborador_id: string }
        Returns: boolean
      }
      tarefas_eh_dia_util: { Args: { p_data: string }; Returns: boolean }
      tarefas_fechar_papeis_preenchidos: {
        Args: { p_tipo: string }
        Returns: string[]
      }
      tarefas_feriados_do_espelho: {
        Args: { p_cidade?: string; p_uf?: string }
        Returns: string[]
      }
      tarefas_horas_uteis_entre: {
        Args: { p_fim: string; p_inicio: string }
        Returns: number
      }
      tarefas_meu_colaborador_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      tarefas_modelo_aviso_aprovar: {
        Args: { p_aprovar?: boolean; p_id: string }
        Returns: Json
      }
      tarefas_modelo_aviso_ligar: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: Json
      }
      tarefas_modelo_aviso_salvar: { Args: { p_modelo: Json }; Returns: Json }
      tarefas_ocupantes: {
        Args: { p_departamento?: string; p_papel: string; p_sistema?: string }
        Returns: string[]
      }
      tarefas_origem: {
        Args: {
          p_criado_por_id: string
          p_regra_id: string
          p_responsavel_id: string
        }
        Returns: string
      }
      tarefas_pode: {
        Args: {
          p_acao: string
          p_criado_por_id: string
          p_responsavel_id: string
          p_time_id: string
        }
        Returns: boolean
      }
      tarefas_pode_aprovar_aviso: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tarefas_pode_configurar: { Args: { p_time_id: string }; Returns: boolean }
      tarefas_pode_configurar_algum: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tarefas_pode_mudar_prazo: {
        Args: { p_criado_por_id: string; p_responsavel_id: string }
        Returns: boolean
      }
      tarefas_pode_na_tarefa: {
        Args: { p_acao: string; p_tarefa_id: string }
        Returns: boolean
      }
      tarefas_pode_no_anexo: {
        Args: { p_acao: string; p_caminho: string }
        Returns: boolean
      }
      tarefas_pode_ver_quadro: {
        Args: { p_quadro_id: string }
        Returns: boolean
      }
      tarefas_prazo_da_regra: {
        Args: {
          p_agora?: string
          p_dados: Json
          p_regra: Omit<
            Database["public"]["Tables"]["regras_tarefa"]["Row"],
            Database["public"]["Tables"]["regras_tarefa"]["ComputedFields"]
          >
        }
        Returns: string
      }
      tarefas_prazo_horas_uteis: {
        Args: { p_horas: number; p_inicio: string }
        Returns: string
      }
      tarefas_preencher_modelo: {
        Args: { p_dados: Json; p_modelo: string }
        Returns: string
      }
      tarefas_processar_evento: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_origem: string
          p_tipo: string
        }
        Returns: Json
      }
      tarefas_proximo_dia_util: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: string
      }
      tarefas_publicar_ponte: {
        Args: {
          p_prazo_anterior: string
          p_status_anterior: string
          t: Omit<
            Database["public"]["Tables"]["tarefas"]["Row"],
            Database["public"]["Tables"]["tarefas"]["ComputedFields"]
          >
        }
        Returns: string
      }
      tarefas_regra_remover: {
        Args: { p_apagar?: boolean; p_id: string }
        Returns: Json
      }
      tarefas_regra_salvar: { Args: { p_regra: Json }; Returns: Json }
      tarefas_regras_ligar: {
        Args: { p_chaves: string[]; p_ligar?: boolean; p_sistema: string }
        Returns: number
      }
      tarefas_regras_semear: { Args: { p_sistema: string }; Returns: Json }
      tarefas_regras_semente: { Args: { p_sistema?: string }; Returns: Json[] }
      tarefas_resolver_responsavel: {
        Args: {
          p_base?: string
          p_dados: Json
          p_quadro_id?: string
          p_resp: Json
          p_time_id: string
        }
        Returns: Json
      }
      tarefas_responsavel_valido: { Args: { p_resp: Json }; Returns: boolean }
      tarefas_robo_acao: {
        Args: {
          a: Json
          p_exec: Omit<
            Database["public"]["Tables"]["tarefa_robo_execucoes"]["Row"],
            Database["public"]["Tables"]["tarefa_robo_execucoes"]["ComputedFields"]
          >
          p_ordem: number
          p_robo: Omit<
            Database["public"]["Tables"]["tarefa_robos"]["Row"],
            Database["public"]["Tables"]["tarefa_robos"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      tarefas_robo_acao_valida: { Args: { a: Json }; Returns: boolean }
      tarefas_robo_enfileirar: {
        Args: {
          p_chave: string
          p_dados?: Json
          p_gatilho: string
          p_robo_id: string
          p_robo_versao: number
          p_tarefa_id: string
        }
        Returns: string
      }
      tarefas_robo_executar: {
        Args: { p_agora?: string; p_execucao_id: string }
        Returns: string
      }
      tarefas_robo_ligar: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: Json
      }
      tarefas_robo_salvar: { Args: { p_robo: Json }; Returns: Json }
      tarefas_robos_reprocessar: {
        Args: { p_execucao_id: string }
        Returns: boolean
      }
      tarefas_robos_rodar: {
        Args: { p_agora?: string; p_limite?: number }
        Returns: Json
      }
      tarefas_rodizio_escolher: {
        Args: {
          p_chave: string
          p_criterio: string
          p_membros: string[]
          p_quadro_id: string
          p_time_id: string
        }
        Returns: string
      }
      tarefas_somar_dias_uteis: {
        Args: { p_feriados: string[]; p_inicio: string; p_n: number }
        Returns: string
      }
      tarefas_somar_horas_uteis: {
        Args: {
          p_abre?: string
          p_fecha?: string
          p_feriados?: string[]
          p_fuso?: string
          p_horas: number
          p_inicio: string
        }
        Returns: string
      }
      tarefas_status_publicacao: {
        Args: { p_retorno: string }
        Returns: string
      }
      tarefas_subtrair_dias_uteis: {
        Args: { p_feriados: string[]; p_fim: string; p_n: number }
        Returns: string
      }
      tarefas_trata_tipo: { Args: { p_tipo: string }; Returns: boolean }
      tarefas_ultimo_dia_util_ate: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: string
      }
      tarefas_valor: { Args: { p_campo: string; p_dados: Json }; Returns: Json }
      tarefas_varrer_atrasos: { Args: { p_agora?: string }; Returns: number }
      tarefas_varrer_prazos: { Args: { p_agora?: string }; Returns: number }
      tenant_in_my_group: { Args: { _tenant_id: string }; Returns: boolean }
      tirar_desconto_da_ocorrencia: {
        Args: { p_motivo: string; p_ocorrencia_id: string }
        Returns: Json
      }
      triagem_somada: {
        Args: { p_pedido_id: string }
        Returns: {
          aprovada: number
          avisos: number
          repetida: boolean
          teve_reprovada: boolean
        }[]
      }
      triagens_da_compra: {
        Args: { p_pedido_id: string }
        Returns: {
          aprovada: number
          id: string
          lote: string
          raiz: string
          refeita: boolean
          reprovada: number
        }[]
      }
      upsert_cron_heartbeat: {
        Args: { p_error?: string; p_job_name: string; p_status: string }
        Returns: undefined
      }
      user_belongs_to_tenant: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      verifica_acl_secdef: {
        Args: Record<PropertyKey, never>
        Returns: {
          checa_papel: boolean
          funcao: string
          papeis_expostos: string[]
          veredito: string
        }[]
      }
      verificar_integridade_audit_logs: {
        Args: Record<PropertyKey, never>
        Returns: {
          detalhe: string
          primeiro_divergente: string
          sequencia_divergente: number
          situacao: string
          total_registros: number
          verificados_ate: number
        }[]
      }
      verify_xbz_cron_key: { Args: { _key: string }; Returns: boolean }
      xbz_api_body: {
        Args: { _from: number; _len: number; _req_id: number }
        Returns: string
      }
      xbz_api_cache_put: { Args: { _req_id: number }; Returns: boolean }
      xbz_api_enqueue: { Args: { _url: string }; Returns: number }
      xbz_api_result: { Args: { _req_id: number }; Returns: Json }
      xbz_api_write: {
        Args: { _corpo?: string; _metodo: string; _url: string }
        Returns: Json
      }
      xbz_sync_watchdog: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role:
        | "admin"
        | "coordinator"
        | "buyer"
        | "finance"
        | "viewer"
        | "diretor"
        | "assistente"
      audit_action_type:
        | "create"
        | "update"
        | "delete"
        | "view"
        | "export"
        | "login"
        | "logout"
        | "approve"
        | "reject"
        | "cancel"
        | "block"
      audit_entity_type:
        | "solicitacao"
        | "cotacao"
        | "pedido"
        | "pagamento"
        | "fornecedor"
        | "usuario"
        | "configuracao"
        | "relatorio"
      audit_event_type:
        | "create"
        | "update"
        | "delete"
        | "approve"
        | "reject"
        | "auth"
        | "security"
        | "export"
      bid_status: "valid" | "rejected" | "withdrawn" | "winning"
      invitation_status:
        | "pending"
        | "viewed"
        | "declined"
        | "submitted"
        | "expired"
      log_level: "info" | "warn" | "error" | "debug"
      question_type:
        | "text"
        | "number"
        | "single_choice"
        | "multi_choice"
        | "file"
        | "date"
      regime_tributario:
        | "simples_nacional"
        | "lucro_presumido"
        | "lucro_real"
        | "mei"
      saving_type: "negotiated" | "avoidance" | "process" | "specification"
      sourcing_project_status:
        | "backlog"
        | "planning"
        | "execution"
        | "negotiation"
        | "implementation"
        | "completed"
        | "cancelled"
      sourcing_status:
        | "draft"
        | "published"
        | "in_progress"
        | "evaluation"
        | "awarded"
        | "cancelled"
      sourcing_type: "rfi" | "rfp" | "rfq" | "auction"
      status_producao_enum:
        | "pendente"
        | "primeira_peca"
        | "em_producao"
        | "personalizando"
        | "concluido"
      tenant_status: "active" | "suspended" | "trial" | "churned"
      tipo_produto_enum: "importado" | "fabricado" | "personalizado"
      workflow_node_type:
        | "start"
        | "end"
        | "approval"
        | "condition"
        | "action"
        | "delay"
      workflow_status:
        | "pending"
        | "running"
        | "completed"
        | "failed"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "coordinator",
        "buyer",
        "finance",
        "viewer",
        "diretor",
        "assistente",
      ],
      audit_action_type: [
        "create",
        "update",
        "delete",
        "view",
        "export",
        "login",
        "logout",
        "approve",
        "reject",
        "cancel",
        "block",
      ],
      audit_entity_type: [
        "solicitacao",
        "cotacao",
        "pedido",
        "pagamento",
        "fornecedor",
        "usuario",
        "configuracao",
        "relatorio",
      ],
      audit_event_type: [
        "create",
        "update",
        "delete",
        "approve",
        "reject",
        "auth",
        "security",
        "export",
      ],
      bid_status: ["valid", "rejected", "withdrawn", "winning"],
      invitation_status: [
        "pending",
        "viewed",
        "declined",
        "submitted",
        "expired",
      ],
      log_level: ["info", "warn", "error", "debug"],
      question_type: [
        "text",
        "number",
        "single_choice",
        "multi_choice",
        "file",
        "date",
      ],
      regime_tributario: [
        "simples_nacional",
        "lucro_presumido",
        "lucro_real",
        "mei",
      ],
      saving_type: ["negotiated", "avoidance", "process", "specification"],
      sourcing_project_status: [
        "backlog",
        "planning",
        "execution",
        "negotiation",
        "implementation",
        "completed",
        "cancelled",
      ],
      sourcing_status: [
        "draft",
        "published",
        "in_progress",
        "evaluation",
        "awarded",
        "cancelled",
      ],
      sourcing_type: ["rfi", "rfp", "rfq", "auction"],
      status_producao_enum: [
        "pendente",
        "primeira_peca",
        "em_producao",
        "personalizando",
        "concluido",
      ],
      tenant_status: ["active", "suspended", "trial", "churned"],
      tipo_produto_enum: ["importado", "fabricado", "personalizado"],
      workflow_node_type: [
        "start",
        "end",
        "approval",
        "condition",
        "action",
        "delay",
      ],
      workflow_status: [
        "pending",
        "running",
        "completed",
        "failed",
        "cancelled",
      ],
    },
  },
} as const
