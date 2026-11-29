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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          data: Json
          id: string
          updated_at: string
        }
        Insert: {
          data: Json
          id: string
          updated_at?: string
        }
        Update: {
          data?: Json
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hotel_ai_settings: {
        Row: {
          blocked_reason: string | null
          encrypted_key: Json | null
          id: string
          interpreter_model: string | null
          languages: Json
          live_model: string | null
          models: Json
          text_model: string | null
          updated_at: string
        }
        Insert: {
          blocked_reason?: string | null
          encrypted_key?: Json | null
          id: string
          interpreter_model?: string | null
          languages?: Json
          live_model?: string | null
          models?: Json
          text_model?: string | null
          updated_at?: string
        }
        Update: {
          blocked_reason?: string | null
          encrypted_key?: Json | null
          id?: string
          interpreter_model?: string | null
          languages?: Json
          live_model?: string | null
          models?: Json
          text_model?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      hotel_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          entity_id: string | null
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      hotel_chat_messages: {
        Row: {
          created_at: string
          data: Json
          id: string
          sender_id: string
          ticket_id: string
        }
        Insert: {
          created_at?: string
          data: Json
          id: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: []
      }
      hotel_identity_archive: {
        Row: {
          archived_at: string
          dept_id: string | null
          display_name: string
          legacy_id: string
          migrated_to: string | null
          role: string
          room: string | null
        }
        Insert: {
          archived_at?: string
          dept_id?: string | null
          display_name: string
          legacy_id: string
          migrated_to?: string | null
          role: string
          room?: string | null
        }
        Update: {
          archived_at?: string
          dept_id?: string | null
          display_name?: string
          legacy_id?: string
          migrated_to?: string | null
          role?: string
          room?: string | null
        }
        Relationships: []
      }
      hotel_login_limits: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        Insert: {
          attempts?: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      hotel_payments: {
        Row: {
          actor_id: string
          card: number
          cash: number
          created_at: string
          dept_id: string
          id: string
          kind: string
          reason: string
          shift_id: string
          snapshot: Json
          ticket_id: string
        }
        Insert: {
          actor_id: string
          card: number
          cash: number
          created_at?: string
          dept_id: string
          id: string
          kind?: string
          reason?: string
          shift_id: string
          snapshot: Json
          ticket_id: string
        }
        Update: {
          actor_id?: string
          card?: number
          cash?: number
          created_at?: string
          dept_id?: string
          id?: string
          kind?: string
          reason?: string
          shift_id?: string
          snapshot?: Json
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_payments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "hotel_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_payments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_print_agents: {
        Row: {
          created_at: string
          id: string
          last_seen: string | null
          name: string
          printers: Json
          revoked: boolean
          token_hash: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_seen?: string | null
          name: string
          printers?: Json
          revoked?: boolean
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen?: string | null
          name?: string
          printers?: Json
          revoked?: boolean
          token_hash?: string
        }
        Relationships: []
      }
      hotel_print_jobs: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          id: string
          kind: string
          printed_at: string | null
          printer_id: string
          status: string
          ticket_id: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          printed_at?: string | null
          printer_id: string
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          printed_at?: string | null
          printer_id?: string
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_print_jobs_printer_id_fkey"
            columns: ["printer_id"]
            isOneToOne: false
            referencedRelation: "hotel_printers"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_print_settings: {
        Row: {
          auto_print: boolean
          id: string
          updated_at: string
        }
        Insert: {
          auto_print?: boolean
          id?: string
          updated_at?: string
        }
        Update: {
          auto_print?: boolean
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hotel_printers: {
        Row: {
          active: boolean
          agent_id: string
          copies: number
          created_at: string
          dept_ids: Json
          id: string
          label: string
          paper: string
          system_name: string
        }
        Insert: {
          active?: boolean
          agent_id: string
          copies?: number
          created_at?: string
          dept_ids?: Json
          id?: string
          label: string
          paper?: string
          system_name: string
        }
        Update: {
          active?: boolean
          agent_id?: string
          copies?: number
          created_at?: string
          dept_ids?: Json
          id?: string
          label?: string
          paper?: string
          system_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_printers_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "hotel_print_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_shift_reports: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          report: Json
          shift_id: string
          version: number
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          report: Json
          shift_id: string
          version: number
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          report?: Json
          shift_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "hotel_shift_reports_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "hotel_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_shifts: {
        Row: {
          close_note: string | null
          closed_at: string | null
          closed_by: string | null
          counted_card: number | null
          counted_cash: number | null
          dept_id: string
          discrepancy: number | null
          expected_card: number | null
          expected_cash: number | null
          handover_note: string
          id: string
          opened_at: string
          opened_by: string
          opening_card: number
          opening_cash: number
          received_from: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          work_date: string
        }
        Insert: {
          close_note?: string | null
          closed_at?: string | null
          closed_by?: string | null
          counted_card?: number | null
          counted_cash?: number | null
          dept_id: string
          discrepancy?: number | null
          expected_card?: number | null
          expected_cash?: number | null
          handover_note?: string
          id?: string
          opened_at?: string
          opened_by: string
          opening_card?: number
          opening_cash: number
          received_from?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date?: string
        }
        Update: {
          close_note?: string | null
          closed_at?: string | null
          closed_by?: string | null
          counted_card?: number | null
          counted_cash?: number | null
          dept_id?: string
          discrepancy?: number | null
          expected_card?: number | null
          expected_cash?: number | null
          handover_note?: string
          id?: string
          opened_at?: string
          opened_by?: string
          opening_card?: number
          opening_cash?: number
          received_from?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_shifts_received_from_fkey"
            columns: ["received_from"]
            isOneToOne: false
            referencedRelation: "hotel_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_voice_calls: {
        Row: {
          created_at: string
          dept_id: string
          ended_at: string | null
          guest_id: string
          guest_lang: string
          guest_seen: string
          guest_signal: Json
          id: string
          staff_id: string | null
          staff_lang: string
          staff_seen: string | null
          staff_signal: Json
          status: string
          ticket_id: string
        }
        Insert: {
          created_at?: string
          dept_id: string
          ended_at?: string | null
          guest_id: string
          guest_lang: string
          guest_seen?: string
          guest_signal?: Json
          id: string
          staff_id?: string | null
          staff_lang: string
          staff_seen?: string | null
          staff_signal?: Json
          status?: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          dept_id?: string
          ended_at?: string | null
          guest_id?: string
          guest_lang?: string
          guest_seen?: string
          guest_signal?: Json
          id?: string
          staff_id?: string | null
          staff_lang?: string
          staff_seen?: string | null
          staff_signal?: Json
          status?: string
          ticket_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          dept_id: string | null
          display_name: string
          id: string
          language: string
          must_change_password: boolean
          room: string | null
          username: string
          valid_after: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          dept_id?: string | null
          display_name: string
          id: string
          language?: string
          must_change_password?: boolean
          room?: string | null
          username: string
          valid_after?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          dept_id?: string | null
          display_name?: string
          id?: string
          language?: string
          must_change_password?: boolean
          room?: string | null
          username?: string
          valid_after?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          created_at: string
          data: Json
          id: string
        }
        Insert: {
          created_at?: string
          data: Json
          id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      hotel_account_bearer_valid: { Args: never; Returns: boolean }
      hotel_account_save: {
        Args: {
          p_active: boolean
          p_actor: string
          p_dept: string
          p_id: string
          p_language: string
          p_name: string
          p_reset: boolean
          p_role: string
          p_room: string
          p_username: string
        }
        Returns: undefined
      }
      hotel_finance_action: {
        Args: { p_action: string; p_actor: string; p_data: Json }
        Returns: Json
      }
      hotel_guest_privacy_ids: { Args: { p_viewer: string }; Returns: string[] }
      hotel_is_admin: { Args: never; Returns: boolean }
      hotel_login_attempt: { Args: { p_key: string }; Returns: boolean }
      hotel_login_ip_attempt: { Args: { p_key: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
