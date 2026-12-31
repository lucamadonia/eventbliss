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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          category: string
          description: string
          icon: string
          id: string
          name: string
          points: number | null
          rarity: string | null
          requirement_type: string
          requirement_value: number
        }
        ComputedFields: never
        Insert: {
          category: string
          description: string
          icon: string
          id: string
          name: string
          points?: number | null
          rarity?: string | null
          requirement_type: string
          requirement_value: number
        }
        Update: {
          category?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          points?: number | null
          rarity?: string | null
          requirement_type?: string
          requirement_value?: number
        }
        Relationships: []
      }
      activity_comments: {
        Row: {
          activity_id: string
          content: string
          created_at: string
          id: string
          participant_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          content: string
          created_at?: string
          id?: string
          participant_id: string
        }
        Update: {
          activity_id?: string
          content?: string
          created_at?: string
          id?: string
          participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_comments_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "schedule_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_comments_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "activity_comments_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_email: string | null
          admin_user_id: string
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          target_id: string | null
          target_type: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_email?: string | null
          admin_user_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          admin_email?: string | null
          admin_user_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_messages: {
        Row: {
          admin_id: string
          content: string
          created_at: string | null
          id: string
          subject: string
          template_key: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          content: string
          created_at?: string | null
          id?: string
          subject: string
          template_key?: string | null
          user_id: string
        }
        Update: {
          admin_id?: string
          content?: string
          created_at?: string | null
          id?: string
          subject?: string
          template_key?: string | null
          user_id?: string
        }
        Relationships: []
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          commission_amount: number
          commission_rate: number
          commission_type: Database["public"]["Enums"]["commission_type"]
          created_at: string
          currency: string | null
          customer_email: string | null
          id: string
          notes: string | null
          order_amount: number
          payout_id: string | null
          redemption_id: string | null
          status: Database["public"]["Enums"]["commission_status"] | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          subscription_id: string | null
          updated_at: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          commission_amount: number
          commission_rate: number
          commission_type: Database["public"]["Enums"]["commission_type"]
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          id?: string
          notes?: string | null
          order_amount: number
          payout_id?: string | null
          redemption_id?: string | null
          status?: Database["public"]["Enums"]["commission_status"] | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subscription_id?: string | null
          updated_at?: string
          voucher_id?: string | null
        }
        Update: {
          affiliate_id?: string
          commission_amount?: number
          commission_rate?: number
          commission_type?: Database["public"]["Enums"]["commission_type"]
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          id?: string
          notes?: string | null
          order_amount?: number
          payout_id?: string | null
          redemption_id?: string | null
          status?: Database["public"]["Enums"]["commission_status"] | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subscription_id?: string | null
          updated_at?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "affiliate_payouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_redemption_id_fkey"
            columns: ["redemption_id"]
            isOneToOne: false
            referencedRelation: "voucher_redemptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_payouts: {
        Row: {
          affiliate_id: string
          amount: number
          commission_count: number | null
          created_at: string
          currency: string | null
          id: string
          notes: string | null
          payout_method: Database["public"]["Enums"]["payout_method"]
          payout_reference: string | null
          period_end: string | null
          period_start: string | null
          processed_at: string | null
          processed_by: string | null
          status: Database["public"]["Enums"]["payout_status"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount: number
          commission_count?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          notes?: string | null
          payout_method: Database["public"]["Enums"]["payout_method"]
          payout_reference?: string | null
          period_end?: string | null
          period_start?: string | null
          processed_at?: string | null
          processed_by?: string | null
          status?: Database["public"]["Enums"]["payout_status"] | null
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          amount?: number
          commission_count?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          notes?: string | null
          payout_method?: Database["public"]["Enums"]["payout_method"]
          payout_reference?: string | null
          period_end?: string | null
          period_start?: string | null
          processed_at?: string | null
          processed_by?: string | null
          status?: Database["public"]["Enums"]["payout_status"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_payouts_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_vouchers: {
        Row: {
          affiliate_id: string
          created_at: string
          custom_commission_rate: number | null
          custom_commission_type:
            | Database["public"]["Enums"]["commission_type"]
            | null
          id: string
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          custom_commission_rate?: number | null
          custom_commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          id?: string
          voucher_id: string
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          custom_commission_rate?: number | null
          custom_commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          id?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_vouchers_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_vouchers_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          commission_rate: number | null
          commission_type: Database["public"]["Enums"]["commission_type"] | null
          company_name: string | null
          contact_name: string
          created_at: string
          email: string
          id: string
          notes: string | null
          payout_details: Json | null
          payout_method: Database["public"]["Enums"]["payout_method"] | null
          pending_balance: number | null
          phone: string | null
          status: Database["public"]["Enums"]["affiliate_status"] | null
          tax_id: string | null
          tier: Database["public"]["Enums"]["affiliate_tier"] | null
          total_earnings: number | null
          updated_at: string
          user_id: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          commission_rate?: number | null
          commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          company_name?: string | null
          contact_name: string
          created_at?: string
          email: string
          id?: string
          notes?: string | null
          payout_details?: Json | null
          payout_method?: Database["public"]["Enums"]["payout_method"] | null
          pending_balance?: number | null
          phone?: string | null
          status?: Database["public"]["Enums"]["affiliate_status"] | null
          tax_id?: string | null
          tier?: Database["public"]["Enums"]["affiliate_tier"] | null
          total_earnings?: number | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Update: {
          commission_rate?: number | null
          commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          company_name?: string | null
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          notes?: string | null
          payout_details?: Json | null
          payout_method?: Database["public"]["Enums"]["payout_method"] | null
          pending_balance?: number | null
          phone?: string | null
          status?: Database["public"]["Enums"]["affiliate_status"] | null
          tax_id?: string | null
          tier?: Database["public"]["Enums"]["affiliate_tier"] | null
          total_earnings?: number | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Relationships: []
      }
      agencies: {
        Row: {
          accent_color: string | null
          address: string | null
          city: string | null
          country: string | null
          created_at: string
          custom_domain: string | null
          email: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          marketplace_enabled: boolean | null
          marketplace_tier: string | null
          max_events: number | null
          max_members: number | null
          name: string
          owner_id: string
          phone: string | null
          primary_color: string | null
          slug: string
          storage_limit_gb: number | null
          subscription_plan: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          custom_domain?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          marketplace_enabled?: boolean | null
          marketplace_tier?: string | null
          max_events?: number | null
          max_members?: number | null
          name: string
          owner_id: string
          phone?: string | null
          primary_color?: string | null
          slug: string
          storage_limit_gb?: number | null
          subscription_plan?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          accent_color?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          custom_domain?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          marketplace_enabled?: boolean | null
          marketplace_tier?: string | null
          max_events?: number | null
          max_members?: number | null
          name?: string
          owner_id?: string
          phone?: string | null
          primary_color?: string | null
          slug?: string
          storage_limit_gb?: number | null
          subscription_plan?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      agency_affiliates: {
        Row: {
          affiliate_id: string | null
          agency_city: string
          agency_country: string
          agency_id: string
          agency_name: string
          commission_rate: number | null
          commission_type: Database["public"]["Enums"]["commission_type"] | null
          contact_email: string | null
          created_at: string | null
          description_ar: string | null
          description_de: string | null
          description_en: string | null
          description_es: string | null
          description_fr: string | null
          description_it: string | null
          description_nl: string | null
          description_pl: string | null
          description_pt: string | null
          description_tr: string | null
          id: string
          is_verified: boolean | null
          phone: string | null
          status: string | null
          total_bookings: number | null
          total_commission: number | null
          total_referrals: number | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id?: string | null
          agency_city: string
          agency_country: string
          agency_id: string
          agency_name: string
          commission_rate?: number | null
          commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          contact_email?: string | null
          created_at?: string | null
          description_ar?: string | null
          description_de?: string | null
          description_en?: string | null
          description_es?: string | null
          description_fr?: string | null
          description_it?: string | null
          description_nl?: string | null
          description_pl?: string | null
          description_pt?: string | null
          description_tr?: string | null
          id?: string
          is_verified?: boolean | null
          phone?: string | null
          status?: string | null
          total_bookings?: number | null
          total_commission?: number | null
          total_referrals?: number | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          affiliate_id?: string | null
          agency_city?: string
          agency_country?: string
          agency_id?: string
          agency_name?: string
          commission_rate?: number | null
          commission_type?:
            | Database["public"]["Enums"]["commission_type"]
            | null
          contact_email?: string | null
          created_at?: string | null
          description_ar?: string | null
          description_de?: string | null
          description_en?: string | null
          description_es?: string | null
          description_fr?: string | null
          description_it?: string | null
          description_nl?: string | null
          description_pl?: string | null
          description_pt?: string | null
          description_tr?: string | null
          id?: string
          is_verified?: boolean | null
          phone?: string | null
          status?: string | null
          total_bookings?: number | null
          total_commission?: number | null
          total_referrals?: number | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_affiliates_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_directory: {
        Row: {
          affiliate_id: string | null
          agency_goals: string | null
          agency_size: string | null
          city: string
          contact_person: string | null
          contact_phone: string | null
          contact_role: string | null
          country: string
          country_code: string
          created_at: string
          description: string | null
          email: string | null
          estimated_budget: string | null
          id: number
          invite_token: string | null
          last_outreach_at: string | null
          last_response: string | null
          last_response_at: string | null
          name: string
          notes: string | null
          outreach_campaign_id: string | null
          outreach_notes: string | null
          outreach_status: string | null
          phone: string | null
          priority: string | null
          response_sentiment: string | null
          status: string
          tags: string[] | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id?: string | null
          agency_goals?: string | null
          agency_size?: string | null
          city: string
          contact_person?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          country?: string
          country_code?: string
          created_at?: string
          description?: string | null
          email?: string | null
          estimated_budget?: string | null
          id?: never
          invite_token?: string | null
          last_outreach_at?: string | null
          last_response?: string | null
          last_response_at?: string | null
          name: string
          notes?: string | null
          outreach_campaign_id?: string | null
          outreach_notes?: string | null
          outreach_status?: string | null
          phone?: string | null
          priority?: string | null
          response_sentiment?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          affiliate_id?: string | null
          agency_goals?: string | null
          agency_size?: string | null
          city?: string
          contact_person?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          country?: string
          country_code?: string
          created_at?: string
          description?: string | null
          email?: string | null
          estimated_budget?: string | null
          id?: never
          invite_token?: string | null
          last_outreach_at?: string | null
          last_response?: string | null
          last_response_at?: string | null
          name?: string
          notes?: string | null
          outreach_campaign_id?: string | null
          outreach_notes?: string | null
          outreach_status?: string | null
          phone?: string | null
          priority?: string | null
          response_sentiment?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_directory_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_directory_outreach_campaign_id_fkey"
            columns: ["outreach_campaign_id"]
            isOneToOne: false
            referencedRelation: "agency_outreach_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_guides: {
        Row: {
          agency_id: string
          avatar_url: string | null
          color: string | null
          created_at: string | null
          email: string | null
          id: string
          is_active: boolean | null
          max_daily_bookings: number | null
          name: string
          notes: string | null
          phone: string | null
          specialties: string[] | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          avatar_url?: string | null
          color?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          max_daily_bookings?: number | null
          name: string
          notes?: string | null
          phone?: string | null
          specialties?: string[] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          agency_id?: string
          avatar_url?: string | null
          color?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          max_daily_bookings?: number | null
          name?: string
          notes?: string | null
          phone?: string | null
          specialties?: string[] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_guides_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_guides_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      agency_interactions: {
        Row: {
          agency_id: string
          agency_name: string
          booking_value: number | null
          converted: boolean | null
          converted_at: string | null
          created_at: string | null
          event_id: string | null
          id: string
          interaction_type: string
          metadata: Json | null
          ref_code: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          agency_name: string
          booking_value?: number | null
          converted?: boolean | null
          converted_at?: string | null
          created_at?: string | null
          event_id?: string | null
          id?: string
          interaction_type: string
          metadata?: Json | null
          ref_code?: string | null
          user_id?: string | null
        }
        Update: {
          agency_id?: string
          agency_name?: string
          booking_value?: number | null
          converted?: boolean | null
          converted_at?: string | null
          created_at?: string | null
          event_id?: string | null
          id?: string
          interaction_type?: string
          metadata?: Json | null
          ref_code?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_interactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_marketplace_subscriptions: {
        Row: {
          agency_id: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean | null
          started_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          started_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          started_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_marketplace_subscriptions_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: true
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_marketplace_subscriptions_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: true
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      agency_members: {
        Row: {
          agency_id: string
          created_at: string
          email: string
          id: string
          invite_token: string | null
          invited_at: string | null
          invited_by: string | null
          joined_at: string | null
          role: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          created_at?: string
          email: string
          id?: string
          invite_token?: string | null
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          agency_id?: string
          created_at?: string
          email?: string
          id?: string
          invite_token?: string | null
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_members_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_members_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      agency_notifications: {
        Row: {
          agency_id: string
          created_at: string
          description: string | null
          event_id: string | null
          id: string
          is_read: boolean | null
          read_at: string | null
          title: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          created_at?: string
          description?: string | null
          event_id?: string | null
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          title: string
          type: string
          user_id?: string | null
        }
        Update: {
          agency_id?: string
          created_at?: string
          description?: string | null
          event_id?: string | null
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_notifications_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_notifications_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "agency_notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_outreach_activity: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          directory_id: number
          id: string
          performed_by: string | null
          stage: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          directory_id: number
          id?: string
          performed_by?: string | null
          stage?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          directory_id?: number
          id?: string
          performed_by?: string | null
          stage?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_outreach_activity_directory_id_fkey"
            columns: ["directory_id"]
            isOneToOne: false
            referencedRelation: "agency_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_outreach_campaigns: {
        Row: {
          created_at: string | null
          created_by: string | null
          drip_rate: number
          id: string
          name: string
          sender_email: string
          sender_name: string
          stats_contacted: number | null
          stats_converted: number | null
          stats_responded: number | null
          status: string
          target_filter: Json | null
          template_stage1_body: string
          template_stage1_subject: string
          template_stage2_body: string | null
          template_stage2_subject: string | null
          template_stage3_body: string | null
          template_stage3_subject: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          drip_rate?: number
          id?: string
          name: string
          sender_email?: string
          sender_name?: string
          stats_contacted?: number | null
          stats_converted?: number | null
          stats_responded?: number | null
          status?: string
          target_filter?: Json | null
          template_stage1_body: string
          template_stage1_subject: string
          template_stage2_body?: string | null
          template_stage2_subject?: string | null
          template_stage3_body?: string | null
          template_stage3_subject?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          drip_rate?: number
          id?: string
          name?: string
          sender_email?: string
          sender_name?: string
          stats_contacted?: number | null
          stats_converted?: number | null
          stats_responded?: number | null
          status?: string
          target_filter?: Json | null
          template_stage1_body?: string
          template_stage1_subject?: string
          template_stage2_body?: string | null
          template_stage2_subject?: string | null
          template_stage3_body?: string | null
          template_stage3_subject?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      agency_outreach_queue: {
        Row: {
          campaign_id: string
          created_at: string | null
          directory_id: number
          id: string
          invite_token: string | null
          notes: string | null
          personalized_body: string | null
          personalized_subject: string | null
          scheduled_at: string
          sent_at: string | null
          stage: string
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string | null
          directory_id: number
          id?: string
          invite_token?: string | null
          notes?: string | null
          personalized_body?: string | null
          personalized_subject?: string | null
          scheduled_at?: string
          sent_at?: string | null
          stage?: string
          status?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string | null
          directory_id?: number
          id?: string
          invite_token?: string | null
          notes?: string | null
          personalized_body?: string | null
          personalized_subject?: string | null
          scheduled_at?: string
          sent_at?: string | null
          stage?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_outreach_queue_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "agency_outreach_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_outreach_queue_directory_id_fkey"
            columns: ["directory_id"]
            isOneToOne: false
            referencedRelation: "agency_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_stripe_accounts: {
        Row: {
          agency_id: string
          charges_enabled: boolean | null
          country: string | null
          created_at: string
          default_currency: string | null
          details_submitted: boolean | null
          id: string
          onboarding_complete: boolean | null
          payouts_enabled: boolean | null
          stripe_account_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          charges_enabled?: boolean | null
          country?: string | null
          created_at?: string
          default_currency?: string | null
          details_submitted?: boolean | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          charges_enabled?: boolean | null
          country?: string | null
          created_at?: string
          default_currency?: string | null
          details_submitted?: boolean | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_stripe_accounts_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: true
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_stripe_accounts_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: true
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      ai_credit_adjustments: {
        Row: {
          adjusted_by: string
          amount: number
          created_at: string
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjusted_by: string
          amount: number
          created_at?: string
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          adjusted_by?: string
          amount?: number
          created_at?: string
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          created_at: string
          event_id: string | null
          id: string
          request_type: string
          tokens_used: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id?: string | null
          id?: string
          request_type: string
          tokens_used?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string | null
          id?: string
          request_type?: string
          tokens_used?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      board_pin_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          pin_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          pin_id: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          pin_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_pin_comments_pin_id_fkey"
            columns: ["pin_id"]
            isOneToOne: false
            referencedRelation: "board_pins"
            referencedColumns: ["id"]
          },
        ]
      }
      board_pin_reactions: {
        Row: {
          created_at: string
          emoji: string
          pin_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string
          pin_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          pin_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_pin_reactions_pin_id_fkey"
            columns: ["pin_id"]
            isOneToOne: false
            referencedRelation: "board_pins"
            referencedColumns: ["id"]
          },
        ]
      }
      board_pins: {
        Row: {
          board_id: string
          category: string
          created_at: string
          created_by: string | null
          embed_html: string | null
          event_id: string
          id: string
          image_path: string | null
          kind: string
          note: string | null
          source: string
          title: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          category?: string
          created_at?: string
          created_by?: string | null
          embed_html?: string | null
          event_id: string
          id?: string
          image_path?: string | null
          kind?: string
          note?: string | null
          source?: string
          title?: string | null
          url?: string | null
        }
        Update: {
          board_id?: string
          category?: string
          created_at?: string
          created_by?: string | null
          embed_html?: string | null
          event_id?: string
          id?: string
          image_path?: string | null
          kind?: string
          note?: string | null
          source?: string
          title?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_pins_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "event_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_pins_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_guide_assignments: {
        Row: {
          booking_id: string
          confirmed: boolean | null
          confirmed_at: string | null
          created_at: string | null
          guide_id: string
          id: string
          notes: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          confirmed?: boolean | null
          confirmed_at?: string | null
          created_at?: string | null
          guide_id: string
          id?: string
          notes?: string | null
          role?: string | null
        }
        Update: {
          booking_id?: string
          confirmed?: boolean | null
          confirmed_at?: string | null
          created_at?: string | null
          guide_id?: string
          id?: string
          notes?: string | null
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_guide_assignments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "agency_booking_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guide_assignments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guide_assignments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings_zero_paid"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guide_assignments_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_items: {
        Row: {
          actual_amount: number | null
          approved_at: string | null
          approved_by: string | null
          category: string
          created_at: string
          currency: string | null
          description: string
          event_id: string
          id: string
          is_approved: boolean | null
          notes: string | null
          planned_amount: number
          quoted_amount: number | null
          sort_order: number | null
          subcategory: string | null
          updated_at: string
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          currency?: string | null
          description: string
          event_id: string
          id?: string
          is_approved?: boolean | null
          notes?: string | null
          planned_amount?: number
          quoted_amount?: number | null
          sort_order?: number | null
          subcategory?: string | null
          updated_at?: string
          vendor_id?: string | null
        }
        Update: {
          actual_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          currency?: string | null
          description?: string
          event_id?: string
          id?: string
          is_approved?: boolean | null
          notes?: string | null
          planned_amount?: number
          quoted_amount?: number | null
          sort_order?: number | null
          subcategory?: string | null
          updated_at?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budget_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_items_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_tokens: {
        Row: {
          agency_id: string | null
          created_at: string | null
          guide_id: string | null
          id: string
          is_active: boolean | null
          last_accessed_at: string | null
          scope: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          agency_id?: string | null
          created_at?: string | null
          guide_id?: string | null
          id?: string
          is_active?: boolean | null
          last_accessed_at?: string | null
          scope?: string | null
          token?: string
        }
        Update: {
          agency_id?: string | null
          created_at?: string | null
          guide_id?: string | null
          id?: string
          is_active?: boolean | null
          last_accessed_at?: string | null
          scope?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_tokens_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_tokens_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "calendar_tokens_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "agency_members"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_tokens: {
        Row: {
          agency_id: string
          client_email: string | null
          client_name: string | null
          created_at: string
          event_id: string
          expires_at: string | null
          id: string
          is_active: boolean | null
          permissions: Json | null
          token: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          event_id: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          token?: string
        }
        Update: {
          agency_id?: string
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          event_id?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_access_tokens_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_access_tokens_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "client_access_tokens_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      closeenough_questions: {
        Row: {
          answer: number
          as_of_year: number | null
          category: string
          created_at: string
          created_by: string | null
          difficulty: number
          frame_key: string
          id: string
          is_active: boolean
          languages: string[]
          name_i18n: NonNullable<Json>
          question_i18n: Json | null
          source_label: string
          source_url: string | null
          tolerance_pct: number
          unit_key: string
          wikidata_property: string | null
          wikidata_qid: string | null
        }
        ComputedFields: never
        Insert: {
          answer: number
          as_of_year?: number | null
          category: string
          created_at?: string
          created_by?: string | null
          difficulty?: number
          frame_key: string
          id?: string
          is_active?: boolean
          languages?: string[]
          name_i18n?: NonNullable<Json>
          question_i18n?: Json | null
          source_label: string
          source_url?: string | null
          tolerance_pct?: number
          unit_key: string
          wikidata_property?: string | null
          wikidata_qid?: string | null
        }
        Update: {
          answer?: number
          as_of_year?: number | null
          category?: string
          created_at?: string
          created_by?: string | null
          difficulty?: number
          frame_key?: string
          id?: string
          is_active?: boolean
          languages?: string[]
          name_i18n?: NonNullable<Json>
          question_i18n?: Json | null
          source_label?: string
          source_url?: string | null
          tolerance_pct?: number
          unit_key?: string
          wikidata_property?: string | null
          wikidata_qid?: string | null
        }
        Relationships: []
      }
      community_users_meta: {
        Row: {
          created_at: string
          marketing_opt_in: boolean
          rules_accepted_at: string | null
          rules_accepted_version: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          marketing_opt_in?: boolean
          rules_accepted_at?: string | null
          rules_accepted_version?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          marketing_opt_in?: boolean
          rules_accepted_at?: string | null
          rules_accepted_version?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      controller_game_limits: {
        Row: {
          game_id: string
          max_players: number
          min_players: number
          premium: boolean
        }
        ComputedFields: never
        Insert: {
          game_id: string
          max_players: number
          min_players: number
          premium: boolean
        }
        Update: {
          game_id?: string
          max_players?: number
          min_players?: number
          premium?: boolean
        }
        Relationships: []
      }
      controller_parties: {
        Row: {
          code: string
          created_at: string
          current_game_id: string | null
          current_match_id: string | null
          dropped_participant_ids: string[]
          expires_at: string
          host_player_id: string
          host_plays: boolean
          host_user_id: string
          id: string
          local_started_at: string | null
          min_client: number
          participant_ids: string[]
          playlist: NonNullable<Json>
          revision: number
          status: string
          tv_code: string | null
          web_invite: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_game_id?: string | null
          current_match_id?: string | null
          dropped_participant_ids?: string[]
          expires_at?: string
          host_player_id: string
          host_plays?: boolean
          host_user_id: string
          id?: string
          local_started_at?: string | null
          min_client?: number
          participant_ids?: string[]
          playlist?: NonNullable<Json>
          revision?: number
          status?: string
          tv_code?: string | null
          web_invite?: string
        }
        Update: {
          code?: string
          created_at?: string
          current_game_id?: string | null
          current_match_id?: string | null
          dropped_participant_ids?: string[]
          expires_at?: string
          host_player_id?: string
          host_plays?: boolean
          host_user_id?: string
          id?: string
          local_started_at?: string | null
          min_client?: number
          participant_ids?: string[]
          playlist?: NonNullable<Json>
          revision?: number
          status?: string
          tv_code?: string | null
          web_invite?: string
        }
        Relationships: [
          {
            foreignKeyName: "controller_parties_current_game_id_fkey"
            columns: ["current_game_id"]
            isOneToOne: false
            referencedRelation: "controller_game_limits"
            referencedColumns: ["game_id"]
          },
        ]
      }
      controller_party_members: {
        Row: {
          avatar: string
          banned: boolean
          color: string
          controlled_by: string | null
          joined_at: string
          left_at: string | null
          name: string
          party_id: string
          pending_claim_player: string | null
          pending_claim_user: string | null
          player_id: string
          previous_player_ids: string[]
          released_from_user: string | null
          user_id: string | null
          web_secret_hash: string | null
        }
        ComputedFields: never
        Insert: {
          avatar: string
          banned?: boolean
          color: string
          controlled_by?: string | null
          joined_at?: string
          left_at?: string | null
          name: string
          party_id: string
          pending_claim_player?: string | null
          pending_claim_user?: string | null
          player_id: string
          previous_player_ids?: string[]
          released_from_user?: string | null
          user_id?: string | null
          web_secret_hash?: string | null
        }
        Update: {
          avatar?: string
          banned?: boolean
          color?: string
          controlled_by?: string | null
          joined_at?: string
          left_at?: string | null
          name?: string
          party_id?: string
          pending_claim_player?: string | null
          pending_claim_user?: string | null
          player_id?: string
          previous_player_ids?: string[]
          released_from_user?: string | null
          user_id?: string | null
          web_secret_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "controller_party_members_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "controller_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      controller_party_results: {
        Row: {
          created_at: string
          game_id: string
          match_id: string
          party_id: string
          scored: boolean
          scores: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          match_id: string
          party_id: string
          scored: boolean
          scores: NonNullable<Json>
        }
        Update: {
          created_at?: string
          game_id?: string
          match_id?: string
          party_id?: string
          scored?: boolean
          scores?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "controller_party_results_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "controller_game_limits"
            referencedColumns: ["game_id"]
          },
          {
            foreignKeyName: "controller_party_results_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "controller_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      event_boards: {
        Row: {
          contribute_mode: string
          cover_pin_id: string | null
          created_at: string
          created_by: string | null
          event_id: string
          guests_can_pin: boolean
          guests_can_view: boolean
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contribute_mode?: string
          cover_pin_id?: string | null
          created_at?: string
          created_by?: string | null
          event_id: string
          guests_can_pin?: boolean
          guests_can_view?: boolean
          id?: string
          title?: string
          updated_at?: string
        }
        Update: {
          contribute_mode?: string
          cover_pin_id?: string | null
          created_at?: string
          created_by?: string | null
          event_id?: string
          guests_can_pin?: boolean
          guests_can_view?: boolean
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_boards_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_files: {
        Row: {
          category: string | null
          created_at: string
          event_id: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          uploaded_by: string | null
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          event_id: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          event_id?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_files_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_folder_assignments: {
        Row: {
          assigned_at: string
          event_id: string
          folder_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          event_id: string
          folder_id: string
          id?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          event_id?: string
          folder_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_folder_assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_folder_assignments_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "event_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      event_folders: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          sort_order: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          sort_order?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          sort_order?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_notes: {
        Row: {
          author_id: string | null
          author_name: string | null
          content: string
          created_at: string
          event_id: string
          id: string
          is_pinned: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          content: string
          created_at?: string
          event_id: string
          id?: string
          is_pinned?: boolean | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          content?: string
          created_at?: string
          event_id?: string
          id?: string
          is_pinned?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_notes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_tasks: {
        Row: {
          assignee_id: string | null
          assignee_name: string | null
          category: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          event_id: string
          id: string
          priority: string | null
          sort_order: number | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          assignee_name?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          event_id: string
          id?: string
          priority?: string | null
          sort_order?: number | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          assignee_name?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          event_id?: string
          id?: string
          priority?: string | null
          sort_order?: number | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_tasks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_templates: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          event_type: string | null
          id: string
          name: string
          template_data: Json | null
          times_used: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          event_type?: string | null
          id?: string
          name: string
          template_data?: Json | null
          times_used?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          event_type?: string | null
          id?: string
          name?: string
          template_data?: Json | null
          times_used?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_vendors: {
        Row: {
          agreed_price: number | null
          contract_status: string | null
          contract_url: string | null
          created_at: string
          deposit_amount: number | null
          deposit_paid: boolean | null
          event_id: string
          id: string
          notes: string | null
          service_description: string | null
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          agreed_price?: number | null
          contract_status?: string | null
          contract_url?: string | null
          created_at?: string
          deposit_amount?: number | null
          deposit_paid?: boolean | null
          event_id: string
          id?: string
          notes?: string | null
          service_description?: string | null
          updated_at?: string
          vendor_id: string
        }
        Update: {
          agreed_price?: number | null
          contract_status?: string | null
          contract_url?: string | null
          created_at?: string
          deposit_amount?: number | null
          deposit_paid?: boolean | null
          event_id?: string
          id?: string
          notes?: string | null
          service_description?: string | null
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_vendors_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_vendors_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          access_code: string | null
          actual_budget: number | null
          agency_id: string | null
          archived_at: string | null
          archived_by: string | null
          client_email: string | null
          client_name: string | null
          created_at: string
          created_by: string | null
          currency: string | null
          deleted_at: string | null
          deleted_by: string | null
          deletion_reason: string | null
          description: string | null
          event_date: string | null
          event_phase: string | null
          event_type: Database["public"]["Enums"]["event_type"]
          expected_guests: number | null
          honoree_name: string
          id: string
          is_public: boolean | null
          locale: string | null
          name: string
          planned_budget: number | null
          settings: Json | null
          slug: string
          status: Database["public"]["Enums"]["event_status"]
          survey_deadline: string | null
          theme: Json | null
          timezone: string | null
          updated_at: string
          venue_address: string | null
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          access_code?: string | null
          actual_budget?: number | null
          agency_id?: string | null
          archived_at?: string | null
          archived_by?: string | null
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          description?: string | null
          event_date?: string | null
          event_phase?: string | null
          event_type?: Database["public"]["Enums"]["event_type"]
          expected_guests?: number | null
          honoree_name: string
          id?: string
          is_public?: boolean | null
          locale?: string | null
          name: string
          planned_budget?: number | null
          settings?: Json | null
          slug: string
          status?: Database["public"]["Enums"]["event_status"]
          survey_deadline?: string | null
          theme?: Json | null
          timezone?: string | null
          updated_at?: string
          venue_address?: string | null
          venue_name?: string | null
        }
        Update: {
          access_code?: string | null
          actual_budget?: number | null
          agency_id?: string | null
          archived_at?: string | null
          archived_by?: string | null
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          description?: string | null
          event_date?: string | null
          event_phase?: string | null
          event_type?: Database["public"]["Enums"]["event_type"]
          expected_guests?: number | null
          honoree_name?: string
          id?: string
          is_public?: boolean | null
          locale?: string | null
          name?: string
          planned_budget?: number | null
          settings?: Json | null
          slug?: string
          status?: Database["public"]["Enums"]["event_status"]
          survey_deadline?: string | null
          theme?: Json | null
          timezone?: string | null
          updated_at?: string
          venue_address?: string | null
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      expense_activity_log: {
        Row: {
          action: string
          actor_participant_id: string | null
          actor_user_id: string | null
          created_at: string
          event_id: string
          expense_id: string | null
          id: number
          payload: NonNullable<Json>
          settlement_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_participant_id?: string | null
          actor_user_id?: string | null
          created_at?: string
          event_id: string
          expense_id?: string | null
          id?: number
          payload?: NonNullable<Json>
          settlement_id?: string | null
        }
        Update: {
          action?: string
          actor_participant_id?: string | null
          actor_user_id?: string | null
          created_at?: string
          event_id?: string
          expense_id?: string | null
          id?: number
          payload?: NonNullable<Json>
          settlement_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_activity_log_actor_participant_id_fkey"
            columns: ["actor_participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expense_activity_log_actor_participant_id_fkey"
            columns: ["actor_participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_activity_log_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_activity_log_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_activity_log_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "expense_settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          color: string | null
          created_at: string
          emoji: string | null
          event_id: string | null
          icon: string | null
          id: string
          is_system: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          emoji?: string | null
          event_id?: string | null
          icon?: string | null
          id?: string
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          emoji?: string | null
          event_id?: string | null
          icon?: string | null
          id?: string
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_payers: {
        Row: {
          amount: number
          created_at: string
          expense_id: string
          id: string
          participant_id: string
          percentage: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          expense_id: string
          id?: string
          participant_id: string
          percentage?: number | null
        }
        Update: {
          amount?: number
          created_at?: string
          expense_id?: string
          id?: string
          participant_id?: string
          percentage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_payers_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_payers_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expense_payers_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_recurring_templates: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          created_by_user_id: string | null
          currency: string
          emoji: string | null
          event_id: string
          frequency: string
          id: string
          is_active: boolean
          last_spawned_at: string | null
          next_run_date: string
          payer_config: NonNullable<Json>
          split_config: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          currency?: string
          emoji?: string | null
          event_id: string
          frequency: string
          id?: string
          is_active?: boolean
          last_spawned_at?: string | null
          next_run_date: string
          payer_config: NonNullable<Json>
          split_config: NonNullable<Json>
          title: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          currency?: string
          emoji?: string | null
          event_id?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_spawned_at?: string | null
          next_run_date?: string
          payer_config?: NonNullable<Json>
          split_config?: NonNullable<Json>
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_recurring_templates_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_settlements: {
        Row: {
          amount: number
          confirmed_by_payee_at: string | null
          confirmed_by_payer_at: string | null
          created_at: string
          currency: string
          event_id: string
          from_participant_id: string
          id: string
          method: string
          note: string | null
          reference_url: string | null
          to_participant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_by_payee_at?: string | null
          confirmed_by_payer_at?: string | null
          created_at?: string
          currency?: string
          event_id: string
          from_participant_id: string
          id?: string
          method: string
          note?: string | null
          reference_url?: string | null
          to_participant_id: string
        }
        Update: {
          amount?: number
          confirmed_by_payee_at?: string | null
          confirmed_by_payer_at?: string | null
          created_at?: string
          currency?: string
          event_id?: string
          from_participant_id?: string
          id?: string
          method?: string
          note?: string | null
          reference_url?: string | null
          to_participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_settlements_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_settlements_from_participant_id_fkey"
            columns: ["from_participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expense_settlements_from_participant_id_fkey"
            columns: ["from_participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_settlements_to_participant_id_fkey"
            columns: ["to_participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expense_settlements_to_participant_id_fkey"
            columns: ["to_participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_shares: {
        Row: {
          amount: number
          created_at: string
          dispute_note: string | null
          dispute_status: string
          expense_id: string
          id: string
          is_paid: boolean | null
          paid_amount: number
          paid_at: string | null
          participant_id: string
          reminded_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          dispute_note?: string | null
          dispute_status?: string
          expense_id: string
          id?: string
          is_paid?: boolean | null
          paid_amount?: number
          paid_at?: string | null
          participant_id: string
          reminded_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          dispute_note?: string | null
          dispute_status?: string
          expense_id?: string
          id?: string
          is_paid?: boolean | null
          paid_amount?: number
          paid_at?: string | null
          participant_id?: string
          reminded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_shares_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_shares_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expense_shares_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          category_id: string | null
          created_at: string
          created_by_user_id: string | null
          created_via: string
          currency: string
          deleted_at: string | null
          deleted_by: string | null
          deletion_reason: string | null
          description: string
          emoji: string | null
          event_id: string
          exchange_rate: number | null
          expense_date: string | null
          id: string
          is_settled_cached: boolean
          notes: string | null
          original_currency: string | null
          paid_by_participant_id: string | null
          receipt_ocr_json: Json | null
          receipt_url: string | null
          recurring_template_id: string | null
          settled_at: string | null
          split_meta: Json | null
          split_type: Database["public"]["Enums"]["split_type"]
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: Database["public"]["Enums"]["expense_category"]
          category_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          created_via?: string
          currency?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          description: string
          emoji?: string | null
          event_id: string
          exchange_rate?: number | null
          expense_date?: string | null
          id?: string
          is_settled_cached?: boolean
          notes?: string | null
          original_currency?: string | null
          paid_by_participant_id?: string | null
          receipt_ocr_json?: Json | null
          receipt_url?: string | null
          recurring_template_id?: string | null
          settled_at?: string | null
          split_meta?: Json | null
          split_type?: Database["public"]["Enums"]["split_type"]
          tags?: string[]
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: Database["public"]["Enums"]["expense_category"]
          category_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          created_via?: string
          currency?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          description?: string
          emoji?: string | null
          event_id?: string
          exchange_rate?: number | null
          expense_date?: string | null
          id?: string
          is_settled_cached?: boolean
          notes?: string | null
          original_currency?: string | null
          paid_by_participant_id?: string | null
          receipt_ocr_json?: Json | null
          receipt_url?: string | null
          recurring_template_id?: string | null
          settled_at?: string | null
          split_meta?: Json | null
          split_type?: Database["public"]["Enums"]["split_type"]
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_participant_id_fkey"
            columns: ["paid_by_participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "expenses_paid_by_participant_id_fkey"
            columns: ["paid_by_participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expenses_recurring"
            columns: ["recurring_template_id"]
            isOneToOne: false
            referencedRelation: "expense_recurring_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_enabled: boolean
          key: string
          name: string
          rollout_percentage: number | null
          target_tiers: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          key: string
          name: string
          rollout_percentage?: number | null
          target_tiers?: string[] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          key?: string
          name?: string
          rollout_percentage?: number | null
          target_tiers?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      fx_rates: {
        Row: {
          base: string
          fetched_at: string
          quote: string
          rate: number
          rate_date: string
          source: string
        }
        ComputedFields: never
        Insert: {
          base: string
          fetched_at?: string
          quote: string
          rate: number
          rate_date: string
          source?: string
        }
        Update: {
          base?: string
          fetched_at?: string
          quote?: string
          rate?: number
          rate_date?: string
          source?: string
        }
        Relationships: []
      }
      game_content: {
        Row: {
          category: string | null
          content: NonNullable<Json>
          content_type: string
          created_at: string | null
          created_by: string | null
          difficulty: string | null
          game_id: string
          id: string
          is_active: boolean | null
          tags: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: NonNullable<Json>
          content_type: string
          created_at?: string | null
          created_by?: string | null
          difficulty?: string | null
          game_id: string
          id?: string
          is_active?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          content?: NonNullable<Json>
          content_type?: string
          created_at?: string | null
          created_by?: string | null
          difficulty?: string | null
          game_id?: string
          id?: string
          is_active?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      game_stats: {
        Row: {
          best_score: number | null
          best_streak: number | null
          created_at: string | null
          game_id: string
          games_played: number | null
          games_won: number | null
          id: string
          last_played_at: string | null
          streak: number | null
          total_score: number | null
          total_time_played: number | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          best_score?: number | null
          best_streak?: number | null
          created_at?: string | null
          game_id: string
          games_played?: number | null
          games_won?: number | null
          id?: string
          last_played_at?: string | null
          streak?: number | null
          total_score?: number | null
          total_time_played?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          best_score?: number | null
          best_streak?: number | null
          created_at?: string | null
          game_id?: string
          games_played?: number | null
          games_won?: number | null
          id?: string
          last_played_at?: string | null
          streak?: number | null
          total_score?: number | null
          total_time_played?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      guide_availability: {
        Row: {
          day_of_week: number | null
          end_time: string
          guide_id: string
          id: number
          is_active: boolean | null
          start_time: string
        }
        ComputedFields: never
        Insert: {
          day_of_week?: number | null
          end_time: string
          guide_id: string
          id?: never
          is_active?: boolean | null
          start_time: string
        }
        Update: {
          day_of_week?: number | null
          end_time?: string
          guide_id?: string
          id?: never
          is_active?: boolean | null
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "guide_availability_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
        ]
      }
      guide_blocked_dates: {
        Row: {
          blocked_date: string
          guide_id: string
          id: number
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          guide_id: string
          id?: never
          reason?: string | null
        }
        Update: {
          blocked_date?: string
          guide_id?: string
          id?: never
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guide_blocked_dates_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_activity: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: number
          influencer_id: number
          performed_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: never
          influencer_id: number
          performed_by?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: never
          influencer_id?: number
          performed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_activity_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_bible_chapters: {
        Row: {
          created_at: string
          icon: string | null
          id: number
          is_published: boolean
          language: string
          slug: string
          sort_order: number
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: never
          is_published?: boolean
          language?: string
          slug: string
          sort_order?: number
          summary?: string | null
          title: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: never
          is_published?: boolean
          language?: string
          slug?: string
          sort_order?: number
          summary?: string | null
          title?: string
        }
        Relationships: []
      }
      influencer_bible_pages: {
        Row: {
          body: string
          chapter_id: number
          created_at: string
          id: number
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          chapter_id: number
          created_at?: string
          id?: never
          sort_order?: number
          title: string
        }
        Update: {
          body?: string
          chapter_id?: number
          created_at?: string
          id?: never
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_bible_pages_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "influencer_bible_chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_bible_progress: {
        Row: {
          page_id: number
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          page_id: number
          read_at?: string
          user_id: string
        }
        Update: {
          page_id?: number
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_bible_progress_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "influencer_bible_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_briefing_assets: {
        Row: {
          created_at: string
          file_name: string
          id: number
          influencer_id: number
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: never
          influencer_id: number
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: never
          influencer_id?: number
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_briefing_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_briefing_templates: {
        Row: {
          approval_required: boolean
          core_message: string | null
          created_at: string
          disclosure_required: boolean
          disclosure_text: string | null
          discount_code: string | null
          discount_note: string | null
          donts: string[] | null
          dos: string[] | null
          extra: string | null
          group_id: number | null
          hashtags: string[] | null
          headline: string | null
          id: number
          internal_notes: string | null
          link_url: string | null
          mention_handles: string[] | null
          name: string
          package_id: number | null
          publish_from: string | null
          publish_until: string | null
          tone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          core_message?: string | null
          created_at?: string
          disclosure_required?: boolean
          disclosure_text?: string | null
          discount_code?: string | null
          discount_note?: string | null
          donts?: string[] | null
          dos?: string[] | null
          extra?: string | null
          group_id?: number | null
          hashtags?: string[] | null
          headline?: string | null
          id?: never
          internal_notes?: string | null
          link_url?: string | null
          mention_handles?: string[] | null
          name: string
          package_id?: number | null
          publish_from?: string | null
          publish_until?: string | null
          tone?: string | null
          updated_at?: string
        }
        Update: {
          approval_required?: boolean
          core_message?: string | null
          created_at?: string
          disclosure_required?: boolean
          disclosure_text?: string | null
          discount_code?: string | null
          discount_note?: string | null
          donts?: string[] | null
          dos?: string[] | null
          extra?: string | null
          group_id?: number | null
          hashtags?: string[] | null
          headline?: string | null
          id?: never
          internal_notes?: string | null
          link_url?: string | null
          mention_handles?: string[] | null
          name?: string
          package_id?: number | null
          publish_from?: string | null
          publish_until?: string | null
          tone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_briefing_templates_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "influencer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_briefing_templates_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "influencer_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_briefings: {
        Row: {
          approval_required: boolean
          core_message: string | null
          created_at: string
          disclosure_required: boolean
          disclosure_text: string | null
          discount_code: string | null
          discount_note: string | null
          donts: string[] | null
          dos: string[] | null
          extra: string | null
          hashtags: string[] | null
          headline: string | null
          id: number
          influencer_id: number
          internal_notes: string | null
          link_url: string | null
          mention_handles: string[] | null
          publish_from: string | null
          publish_until: string | null
          template_id: number | null
          tone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          core_message?: string | null
          created_at?: string
          disclosure_required?: boolean
          disclosure_text?: string | null
          discount_code?: string | null
          discount_note?: string | null
          donts?: string[] | null
          dos?: string[] | null
          extra?: string | null
          hashtags?: string[] | null
          headline?: string | null
          id?: never
          influencer_id: number
          internal_notes?: string | null
          link_url?: string | null
          mention_handles?: string[] | null
          publish_from?: string | null
          publish_until?: string | null
          template_id?: number | null
          tone?: string | null
          updated_at?: string
        }
        Update: {
          approval_required?: boolean
          core_message?: string | null
          created_at?: string
          disclosure_required?: boolean
          disclosure_text?: string | null
          discount_code?: string | null
          discount_note?: string | null
          donts?: string[] | null
          dos?: string[] | null
          extra?: string | null
          hashtags?: string[] | null
          headline?: string | null
          id?: never
          influencer_id?: number
          internal_notes?: string | null
          link_url?: string | null
          mention_handles?: string[] | null
          publish_from?: string | null
          publish_until?: string | null
          template_id?: number | null
          tone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_briefings_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_briefings_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "influencer_briefing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_deals: {
        Row: {
          agreed_at: string | null
          agreed_by: string | null
          briefing_snapshot: Json | null
          commission_rate: number | null
          created_at: string
          ends_at: string | null
          fee_amount: number | null
          fee_currency: string | null
          fee_status: string | null
          id: number
          influencer_id: number
          notes: string | null
          package_id: number | null
          reward_kinds: string[]
          starts_at: string | null
          status: string
          trial_months: number | null
          unlimited: boolean
          updated_at: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          agreed_at?: string | null
          agreed_by?: string | null
          briefing_snapshot?: Json | null
          commission_rate?: number | null
          created_at?: string
          ends_at?: string | null
          fee_amount?: number | null
          fee_currency?: string | null
          fee_status?: string | null
          id?: never
          influencer_id: number
          notes?: string | null
          package_id?: number | null
          reward_kinds?: string[]
          starts_at?: string | null
          status?: string
          trial_months?: number | null
          unlimited?: boolean
          updated_at?: string
          voucher_id?: string | null
        }
        Update: {
          agreed_at?: string | null
          agreed_by?: string | null
          briefing_snapshot?: Json | null
          commission_rate?: number | null
          created_at?: string
          ends_at?: string | null
          fee_amount?: number | null
          fee_currency?: string | null
          fee_status?: string | null
          id?: never
          influencer_id?: number
          notes?: string | null
          package_id?: number | null
          reward_kinds?: string[]
          starts_at?: string | null
          status?: string
          trial_months?: number | null
          unlimited?: boolean
          updated_at?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_deals_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_deals_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "influencer_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_deals_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_deliverables: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          comments: number | null
          created_at: string
          deal_id: number | null
          due_at: string | null
          id: number
          influencer_id: number
          kind: string
          likes: number | null
          notes: string | null
          proof_url: string | null
          reach: number | null
          rejection_reason: string | null
          status: string
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          comments?: number | null
          created_at?: string
          deal_id?: number | null
          due_at?: string | null
          id?: never
          influencer_id: number
          kind: string
          likes?: number | null
          notes?: string | null
          proof_url?: string | null
          reach?: number | null
          rejection_reason?: string | null
          status?: string
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          comments?: number | null
          created_at?: string
          deal_id?: number | null
          due_at?: string | null
          id?: never
          influencer_id?: number
          kind?: string
          likes?: number | null
          notes?: string | null
          proof_url?: string | null
          reach?: number | null
          rejection_reason?: string | null
          status?: string
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_deliverables_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "influencer_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_deliverables_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_directory: {
        Row: {
          affiliate_id: string | null
          avg_views: number | null
          country_code: string | null
          created_at: string
          display_name: string | null
          email: string
          engagement_rate: number | null
          followers: number | null
          group_id: number | null
          handle: string
          id: number
          invite_token: string | null
          language: string | null
          last_outreach_at: string | null
          last_response: string | null
          last_response_at: string | null
          niche: string[] | null
          notes: string | null
          outreach_status: string
          platform: string
          priority: string
          profile_url: string | null
          response_sentiment: string | null
          tags: string[] | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id?: string | null
          avg_views?: number | null
          country_code?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          engagement_rate?: number | null
          followers?: number | null
          group_id?: number | null
          handle: string
          id?: never
          invite_token?: string | null
          language?: string | null
          last_outreach_at?: string | null
          last_response?: string | null
          last_response_at?: string | null
          niche?: string[] | null
          notes?: string | null
          outreach_status?: string
          platform?: string
          priority?: string
          profile_url?: string | null
          response_sentiment?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          affiliate_id?: string | null
          avg_views?: number | null
          country_code?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          engagement_rate?: number | null
          followers?: number | null
          group_id?: number | null
          handle?: string
          id?: never
          invite_token?: string | null
          language?: string | null
          last_outreach_at?: string | null
          last_response?: string | null
          last_response_at?: string | null
          niche?: string[] | null
          notes?: string | null
          outreach_status?: string
          platform?: string
          priority?: string
          profile_url?: string | null
          response_sentiment?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_directory_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_directory_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "influencer_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_groups: {
        Row: {
          created_at: string
          default_commission_rate: number | null
          default_fee_amount: number | null
          default_package_id: number | null
          default_trial_months: number | null
          description: string | null
          id: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_commission_rate?: number | null
          default_fee_amount?: number | null
          default_package_id?: number | null
          default_trial_months?: number | null
          description?: string | null
          id?: never
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_commission_rate?: number | null
          default_fee_amount?: number | null
          default_package_id?: number | null
          default_trial_months?: number | null
          description?: string | null
          id?: never
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_groups_default_package_fkey"
            columns: ["default_package_id"]
            isOneToOne: false
            referencedRelation: "influencer_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_package_items: {
        Row: {
          due_offset_days: number
          id: number
          kind: string
          package_id: number
          quantity: number
          requirements: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          due_offset_days?: number
          id?: never
          kind: string
          package_id: number
          quantity?: number
          requirements?: string | null
          sort_order?: number
        }
        Update: {
          due_offset_days?: number
          id?: never
          kind?: string
          package_id?: number
          quantity?: number
          requirements?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "influencer_package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "influencer_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_packages: {
        Row: {
          created_at: string
          description: string | null
          duration_days: number
          id: number
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_days?: number
          id?: never
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_days?: number
          id?: never
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      marketplace_ai_events: {
        Row: {
          agency_id: string
          agency_tier_at_event: string | null
          ai_response_excerpt: string | null
          booking_id: string | null
          city_hint: string | null
          created_at: string
          event_kind: string
          event_type_hint: string | null
          id: string
          impression_id: string | null
          locale: string | null
          match_category: string | null
          match_position: number | null
          match_score: number | null
          matched_keywords: string[] | null
          referrer_path: string | null
          request_type: string | null
          section_title: string | null
          service_id: string
          source_location: string | null
          user_agent: string | null
          user_event_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          agency_tier_at_event?: string | null
          ai_response_excerpt?: string | null
          booking_id?: string | null
          city_hint?: string | null
          created_at?: string
          event_kind: string
          event_type_hint?: string | null
          id?: string
          impression_id?: string | null
          locale?: string | null
          match_category?: string | null
          match_position?: number | null
          match_score?: number | null
          matched_keywords?: string[] | null
          referrer_path?: string | null
          request_type?: string | null
          section_title?: string | null
          service_id: string
          source_location?: string | null
          user_agent?: string | null
          user_event_id?: string | null
          user_id?: string | null
        }
        Update: {
          agency_id?: string
          agency_tier_at_event?: string | null
          ai_response_excerpt?: string | null
          booking_id?: string | null
          city_hint?: string | null
          created_at?: string
          event_kind?: string
          event_type_hint?: string | null
          id?: string
          impression_id?: string | null
          locale?: string | null
          match_category?: string | null
          match_position?: number | null
          match_score?: number | null
          matched_keywords?: string[] | null
          referrer_path?: string | null
          request_type?: string | null
          section_title?: string | null
          service_id?: string
          source_location?: string | null
          user_agent?: string | null
          user_event_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_ai_events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "agency_booking_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings_zero_paid"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_impression_id_fkey"
            columns: ["impression_id"]
            isOneToOne: false
            referencedRelation: "marketplace_ai_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_user_event_id_fkey"
            columns: ["user_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_availability: {
        Row: {
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean | null
          max_bookings: number | null
          max_participants: number | null
          service_id: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean | null
          max_bookings?: number | null
          max_participants?: number | null
          service_id: string
          start_time: string
        }
        Update: {
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean | null
          max_bookings?: number | null
          max_participants?: number | null
          service_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_availability_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_blocked_dates: {
        Row: {
          blocked_date: string
          id: string
          reason: string | null
          service_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          id?: string
          reason?: string | null
          service_id: string
        }
        Update: {
          blocked_date?: string
          id?: string
          reason?: string | null
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_blocked_dates_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_booking_cancellations: {
        Row: {
          agency_id: string | null
          booking_id: string
          cancelled_by: string
          cancelled_by_user_id: string | null
          created_at: string
          id: string
          reason_code: string
          reason_text: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id?: string | null
          booking_id: string
          cancelled_by: string
          cancelled_by_user_id?: string | null
          created_at?: string
          id?: string
          reason_code: string
          reason_text?: string | null
        }
        Update: {
          agency_id?: string | null
          booking_id?: string
          cancelled_by?: string
          cancelled_by_user_id?: string | null
          created_at?: string
          id?: string
          reason_code?: string
          reason_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_booking_cancellations_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_booking_cancellations_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_booking_cancellations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "agency_booking_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_booking_cancellations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_booking_cancellations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketplace_bookings_zero_paid"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_bookings: {
        Row: {
          agency_id: string
          agency_notes: string | null
          agency_payout_cents: number
          assigned_guide_id: string | null
          assigned_team_member_id: string | null
          booking_date: string
          booking_number: string
          booking_time: string
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          currency: string | null
          customer_email: string
          customer_id: string | null
          customer_name: string
          customer_notes: string | null
          customer_phone: string | null
          event_id: string | null
          id: string
          is_manual: boolean
          language: string | null
          participant_count: number
          payment_method: string
          platform_fee_cents: number
          public_token: string
          refund_amount_cents: number | null
          refunded_at: string | null
          service_id: string
          source: string
          status: Database["public"]["Enums"]["booking_status"]
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          stripe_refund_id: string | null
          stripe_transfer_id: string | null
          total_price_cents: number
          unit_price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          agency_notes?: string | null
          agency_payout_cents: number
          assigned_guide_id?: string | null
          assigned_team_member_id?: string | null
          booking_date: string
          booking_number: string
          booking_time: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string | null
          customer_email: string
          customer_id?: string | null
          customer_name: string
          customer_notes?: string | null
          customer_phone?: string | null
          event_id?: string | null
          id?: string
          is_manual?: boolean
          language?: string | null
          participant_count: number
          payment_method?: string
          platform_fee_cents: number
          public_token?: string
          refund_amount_cents?: number | null
          refunded_at?: string | null
          service_id: string
          source?: string
          status?: Database["public"]["Enums"]["booking_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          total_price_cents: number
          unit_price_cents: number
          updated_at?: string
        }
        Update: {
          agency_id?: string
          agency_notes?: string | null
          agency_payout_cents?: number
          assigned_guide_id?: string | null
          assigned_team_member_id?: string | null
          booking_date?: string
          booking_number?: string
          booking_time?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string | null
          customer_email?: string
          customer_id?: string | null
          customer_name?: string
          customer_notes?: string | null
          customer_phone?: string | null
          event_id?: string | null
          id?: string
          is_manual?: boolean
          language?: string | null
          participant_count?: number
          payment_method?: string
          platform_fee_cents?: number
          public_token?: string
          refund_amount_cents?: number | null
          refunded_at?: string | null
          service_id?: string
          source?: string
          status?: Database["public"]["Enums"]["booking_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          total_price_cents?: number
          unit_price_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_bookings_assigned_guide_id_fkey"
            columns: ["assigned_guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_assigned_team_member_id_fkey"
            columns: ["assigned_team_member_id"]
            isOneToOne: false
            referencedRelation: "agency_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_plan_configs: {
        Row: {
          billing_interval: string | null
          commission_rate_percent: number | null
          created_at: string
          display_name: string
          features: Json | null
          has_ai_integration: boolean | null
          has_featured_listings: boolean | null
          has_profile_page: boolean | null
          id: string
          is_active: boolean | null
          max_listings: number
          price_cents: number
          search_boost_factor: number | null
          sort_order: number | null
          stripe_price_id: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          commission_rate_percent?: number | null
          created_at?: string
          display_name: string
          features?: Json | null
          has_ai_integration?: boolean | null
          has_featured_listings?: boolean | null
          has_profile_page?: boolean | null
          id?: string
          is_active?: boolean | null
          max_listings?: number
          price_cents?: number
          search_boost_factor?: number | null
          sort_order?: number | null
          stripe_price_id?: string | null
          tier: string
          updated_at?: string
        }
        Update: {
          billing_interval?: string | null
          commission_rate_percent?: number | null
          created_at?: string
          display_name?: string
          features?: Json | null
          has_ai_integration?: boolean | null
          has_featured_listings?: boolean | null
          has_profile_page?: boolean | null
          id?: string
          is_active?: boolean | null
          max_listings?: number
          price_cents?: number
          search_boost_factor?: number | null
          sort_order?: number | null
          stripe_price_id?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_reviews: {
        Row: {
          agency_responded_at: string | null
          agency_response: string | null
          booking_id: string
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          is_visible: boolean | null
          rating: number
          service_id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          agency_responded_at?: string | null
          agency_response?: string | null
          booking_id: string
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          is_visible?: boolean | null
          rating: number
          service_id: string
          title?: string | null
        }
        Update: {
          agency_responded_at?: string | null
          agency_response?: string | null
          booking_id?: string
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          is_visible?: boolean | null
          rating?: number
          service_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "agency_booking_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "marketplace_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "marketplace_bookings_zero_paid"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_reviews_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_service_dates: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          max_participants: number | null
          notes: string | null
          service_id: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          max_participants?: number | null
          notes?: string | null
          service_id: string
          start_time: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          max_participants?: number | null
          notes?: string | null
          service_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_service_dates_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_service_translations: {
        Row: {
          created_at: string
          description: string | null
          id: string
          includes: string[] | null
          locale: string
          requirements: string[] | null
          service_id: string
          short_description: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          includes?: string[] | null
          locale: string
          requirements?: string[] | null
          service_id: string
          short_description?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          includes?: string[] | null
          locale?: string
          requirements?: string[] | null
          service_id?: string
          short_description?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_service_translations_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_services: {
        Row: {
          admin_rejection_reason: string | null
          admin_reviewed_at: string | null
          admin_reviewed_by: string | null
          advance_booking_days: number | null
          agency_id: string
          auto_confirm: boolean | null
          avg_rating: number | null
          booking_count: number | null
          booking_mode: string | null
          buffer_after_minutes: number
          buffer_before_minutes: number
          cancellation_policy: string | null
          capacity_per_slot: number
          category: string
          cover_image_url: string | null
          created_at: string
          deposit_percent: number | null
          duration_minutes: number | null
          external_booking_url: string | null
          external_provider: string | null
          external_provider_config: Json | null
          featured_until: string | null
          gallery_urls: string[] | null
          groups_per_guide: number
          groups_per_slot: number
          id: string
          is_featured: boolean | null
          location_address: string | null
          location_city: string | null
          location_country: string | null
          location_type: string | null
          max_participants: number | null
          min_participants: number | null
          payment_method: string
          price_cents: number
          price_type: string
          recurrence_anchor_date: string | null
          recurrence_interval: number
          requires_deposit: boolean | null
          review_count: number | null
          scheduling_mode: string
          slug: string
          status: Database["public"]["Enums"]["listing_status"]
          subcategory: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_rejection_reason?: string | null
          admin_reviewed_at?: string | null
          admin_reviewed_by?: string | null
          advance_booking_days?: number | null
          agency_id: string
          auto_confirm?: boolean | null
          avg_rating?: number | null
          booking_count?: number | null
          booking_mode?: string | null
          buffer_after_minutes?: number
          buffer_before_minutes?: number
          cancellation_policy?: string | null
          capacity_per_slot?: number
          category: string
          cover_image_url?: string | null
          created_at?: string
          deposit_percent?: number | null
          duration_minutes?: number | null
          external_booking_url?: string | null
          external_provider?: string | null
          external_provider_config?: Json | null
          featured_until?: string | null
          gallery_urls?: string[] | null
          groups_per_guide?: number
          groups_per_slot?: number
          id?: string
          is_featured?: boolean | null
          location_address?: string | null
          location_city?: string | null
          location_country?: string | null
          location_type?: string | null
          max_participants?: number | null
          min_participants?: number | null
          payment_method?: string
          price_cents: number
          price_type?: string
          recurrence_anchor_date?: string | null
          recurrence_interval?: number
          requires_deposit?: boolean | null
          review_count?: number | null
          scheduling_mode?: string
          slug: string
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory?: string | null
          updated_at?: string
        }
        Update: {
          admin_rejection_reason?: string | null
          admin_reviewed_at?: string | null
          admin_reviewed_by?: string | null
          advance_booking_days?: number | null
          agency_id?: string
          auto_confirm?: boolean | null
          avg_rating?: number | null
          booking_count?: number | null
          booking_mode?: string | null
          buffer_after_minutes?: number
          buffer_before_minutes?: number
          cancellation_policy?: string | null
          capacity_per_slot?: number
          category?: string
          cover_image_url?: string | null
          created_at?: string
          deposit_percent?: number | null
          duration_minutes?: number | null
          external_booking_url?: string | null
          external_provider?: string | null
          external_provider_config?: Json | null
          featured_until?: string | null
          gallery_urls?: string[] | null
          groups_per_guide?: number
          groups_per_slot?: number
          id?: string
          is_featured?: boolean | null
          location_address?: string | null
          location_city?: string | null
          location_country?: string | null
          location_type?: string | null
          max_participants?: number | null
          min_participants?: number | null
          payment_method?: string
          price_cents?: number
          price_type?: string
          recurrence_anchor_date?: string | null
          recurrence_interval?: number
          requires_deposit?: boolean | null
          review_count?: number | null
          scheduling_mode?: string
          slug?: string
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_services_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_services_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      message_templates: {
        Row: {
          channels: string[] | null
          content_template: string
          created_at: string
          emoji_prefix: string | null
          event_id: string
          id: string
          locale: string | null
          sort_order: number | null
          template_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channels?: string[] | null
          content_template: string
          created_at?: string
          emoji_prefix?: string | null
          event_id: string
          id?: string
          locale?: string | null
          sort_order?: number | null
          template_key: string
          title: string
          updated_at?: string
        }
        Update: {
          channels?: string[] | null
          content_template?: string
          created_at?: string
          emoji_prefix?: string | null
          event_id?: string
          id?: string
          locale?: string | null
          sort_order?: number | null
          template_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          confirmation_token: string | null
          confirmed_at: string | null
          consent_evidence: Json | null
          created_at: string
          email: string
          gdpr_consent: boolean
          id: string
          ip_address: string | null
          locale: string | null
          marketing_consent: boolean
          source: string | null
          subscribed_at: string
          unsubscribed_at: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          confirmation_token?: string | null
          confirmed_at?: string | null
          consent_evidence?: Json | null
          created_at?: string
          email: string
          gdpr_consent?: boolean
          id?: string
          ip_address?: string | null
          locale?: string | null
          marketing_consent?: boolean
          source?: string | null
          subscribed_at?: string
          unsubscribed_at?: string | null
          user_agent?: string | null
        }
        Update: {
          confirmation_token?: string | null
          confirmed_at?: string | null
          consent_evidence?: Json | null
          created_at?: string
          email?: string
          gdpr_consent?: boolean
          id?: string
          ip_address?: string | null
          locale?: string | null
          marketing_consent?: boolean
          source?: string | null
          subscribed_at?: string
          unsubscribed_at?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      ohrwurm_songs: {
        Row: {
          artist: string
          artwork_url: string | null
          base_id: string | null
          chart_markets: string[]
          country: string
          created_at: string
          created_by: string | null
          genre: string
          id: string
          is_active: boolean
          itunes_track_id: number | null
          language: string
          languages: string[]
          preview_url: string | null
          release_date: string | null
          source: string
          spotify_uri: string | null
          title: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          artist: string
          artwork_url?: string | null
          base_id?: string | null
          chart_markets?: string[]
          country?: string
          created_at?: string
          created_by?: string | null
          genre?: string
          id?: string
          is_active?: boolean
          itunes_track_id?: number | null
          language?: string
          languages?: string[]
          preview_url?: string | null
          release_date?: string | null
          source?: string
          spotify_uri?: string | null
          title: string
          updated_at?: string
          year: number
        }
        Update: {
          artist?: string
          artwork_url?: string | null
          base_id?: string | null
          chart_markets?: string[]
          country?: string
          created_at?: string
          created_by?: string | null
          genre?: string
          id?: string
          is_active?: boolean
          itunes_track_id?: number | null
          language?: string
          languages?: string[]
          preview_url?: string | null
          release_date?: string | null
          source?: string
          spotify_uri?: string | null
          title?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      participants: {
        Row: {
          avatar_url: string | null
          can_access_dashboard: boolean | null
          created_at: string
          dashboard_permissions: Json | null
          email: string | null
          event_id: string
          id: string
          invite_claimed_at: string | null
          invite_sent_at: string | null
          invite_token: string | null
          joined_at: string | null
          name: string
          phone: string | null
          response_id: string | null
          role: Database["public"]["Enums"]["participant_role"]
          status: Database["public"]["Enums"]["participant_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          can_access_dashboard?: boolean | null
          created_at?: string
          dashboard_permissions?: Json | null
          email?: string | null
          event_id: string
          id?: string
          invite_claimed_at?: string | null
          invite_sent_at?: string | null
          invite_token?: string | null
          joined_at?: string | null
          name: string
          phone?: string | null
          response_id?: string | null
          role?: Database["public"]["Enums"]["participant_role"]
          status?: Database["public"]["Enums"]["participant_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          can_access_dashboard?: boolean | null
          created_at?: string
          dashboard_permissions?: Json | null
          email?: string | null
          event_id?: string
          id?: string
          invite_claimed_at?: string | null
          invite_sent_at?: string | null
          invite_token?: string | null
          joined_at?: string | null
          name?: string
          phone?: string | null
          response_id?: string | null
          role?: Database["public"]["Enums"]["participant_role"]
          status?: Database["public"]["Enums"]["participant_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      party_mood_votes: {
        Row: {
          choice: string
          match_id: string
          party_id: string
          seat: string
        }
        ComputedFields: never
        Insert: {
          choice: string
          match_id: string
          party_id: string
          seat: string
        }
        Update: {
          choice?: string
          match_id?: string
          party_id?: string
          seat?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_mood_votes_party_id_match_id_fkey"
            columns: ["party_id", "match_id"]
            isOneToOne: false
            referencedRelation: "controller_party_results"
            referencedColumns: ["party_id", "match_id"]
          },
        ]
      }
      party_phone_requests: {
        Row: {
          device_id: string
          expires_at: string
          id: string
          party_id: string
          proof: string
          seat_id: string
          seat_name: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          expires_at?: string
          id?: string
          party_id: string
          proof: string
          seat_id: string
          seat_name: string
        }
        Update: {
          device_id?: string
          expires_at?: string
          id?: string
          party_id?: string
          proof?: string
          seat_id?: string
          seat_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_phone_requests_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "controller_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      pixel_images: {
        Row: {
          aliases: string[]
          answers: NonNullable<Json>
          category: string
          created_at: string
          created_by: string | null
          credit: string
          difficulty: number
          id: string
          image_path: string
          is_active: boolean
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          answers?: NonNullable<Json>
          category: string
          created_at?: string
          created_by?: string | null
          credit: string
          difficulty?: number
          id?: string
          image_path: string
          is_active?: boolean
          source_url?: string | null
        }
        Update: {
          aliases?: string[]
          answers?: NonNullable<Json>
          category?: string
          created_at?: string
          created_by?: string | null
          credit?: string
          difficulty?: number
          id?: string
          image_path?: string
          is_active?: boolean
          source_url?: string | null
        }
        Relationships: []
      }
      plan_configs: {
        Row: {
          ai_credits_monthly: number
          billing_interval: string | null
          created_at: string | null
          display_name: string
          features: Json | null
          id: string
          is_active: boolean | null
          plan_key: string
          price_cents: number | null
          price_currency: string | null
          sort_order: number | null
          stripe_price_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_credits_monthly?: number
          billing_interval?: string | null
          created_at?: string | null
          display_name: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          plan_key: string
          price_cents?: number | null
          price_currency?: string | null
          sort_order?: number | null
          stripe_price_id?: string | null
          updated_at?: string | null
        }
        Update: {
          ai_credits_monthly?: number
          billing_interval?: string | null
          created_at?: string | null
          display_name?: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          plan_key?: string
          price_cents?: number | null
          price_currency?: string | null
          sort_order?: number | null
          stripe_price_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      processed_webhook_events: {
        Row: {
          event_type: string
          id: string
          processed_at: string
          stripe_event_id: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          processed_at?: string
          stripe_event_id: string
        }
        Update: {
          event_type?: string
          id?: string
          processed_at?: string
          stripe_event_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          language: string | null
          must_change_password: boolean | null
          show_in_leaderboard: boolean
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          language?: string | null
          must_change_password?: boolean | null
          show_in_leaderboard?: boolean
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          language?: string | null
          must_change_password?: boolean | null
          show_in_leaderboard?: boolean
          updated_at?: string | null
        }
        Relationships: []
      }
      responses: {
        Row: {
          alcohol: string | null
          attendance: string
          budget: string
          created_at: string
          date_blocks: string[]
          de_city: string | null
          destination: string
          duration_pref: string
          event_id: string | null
          fitness_level: string
          id: string
          meta: Json | null
          partial_days: string | null
          participant: string
          preferences: string[]
          restrictions: string | null
          suggestions: string | null
          travel_pref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alcohol?: string | null
          attendance: string
          budget: string
          created_at?: string
          date_blocks: string[]
          de_city?: string | null
          destination: string
          duration_pref: string
          event_id?: string | null
          fitness_level: string
          id?: string
          meta?: Json | null
          partial_days?: string | null
          participant: string
          preferences: string[]
          restrictions?: string | null
          suggestions?: string | null
          travel_pref: string
          updated_at?: string
        }
        Update: {
          alcohol?: string | null
          attendance?: string
          budget?: string
          created_at?: string
          date_blocks?: string[]
          de_city?: string | null
          destination?: string
          duration_pref?: string
          event_id?: string | null
          fitness_level?: string
          id?: string
          meta?: Json | null
          partial_days?: string | null
          participant?: string
          preferences?: string[]
          restrictions?: string | null
          suggestions?: string | null
          travel_pref?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      run_sheet_items: {
        Row: {
          created_at: string
          cue_notes: string | null
          delay_minutes: number | null
          description: string | null
          duration_minutes: number | null
          end_time: string | null
          event_id: string
          id: string
          responsible_name: string | null
          responsible_role: string | null
          sort_order: number | null
          stage: string | null
          start_time: string
          status: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cue_notes?: string | null
          delay_minutes?: number | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          event_id: string
          id?: string
          responsible_name?: string | null
          responsible_role?: string | null
          sort_order?: number | null
          stage?: string | null
          start_time: string
          status?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cue_notes?: string | null
          delay_minutes?: number | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          event_id?: string
          id?: string
          responsible_name?: string | null
          responsible_role?: string | null
          sort_order?: number | null
          stage?: string | null
          start_time?: string
          status?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "run_sheet_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_activities: {
        Row: {
          category: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          cost_per_person: boolean | null
          created_at: string
          currency: string | null
          day_date: string
          description: string | null
          end_time: string | null
          estimated_cost: number | null
          event_id: string
          id: string
          location: string | null
          location_url: string | null
          notes: string | null
          requirements: string[] | null
          responsible_participant_id: string | null
          sort_order: number | null
          start_time: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          cost_per_person?: boolean | null
          created_at?: string
          currency?: string | null
          day_date: string
          description?: string | null
          end_time?: string | null
          estimated_cost?: number | null
          event_id: string
          id?: string
          location?: string | null
          location_url?: string | null
          notes?: string | null
          requirements?: string[] | null
          responsible_participant_id?: string | null
          sort_order?: number | null
          start_time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          cost_per_person?: boolean | null
          created_at?: string
          currency?: string | null
          day_date?: string
          description?: string | null
          end_time?: string | null
          estimated_cost?: number | null
          event_id?: string
          id?: string
          location?: string | null
          location_url?: string | null
          notes?: string | null
          requirements?: string[] | null
          responsible_participant_id?: string | null
          sort_order?: number | null
          start_time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_activities_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_activities_responsible_participant_id_fkey"
            columns: ["responsible_participant_id"]
            isOneToOne: false
            referencedRelation: "expense_balance_view"
            referencedColumns: ["participant_id"]
          },
          {
            foreignKeyName: "schedule_activities_responsible_participant_id_fkey"
            columns: ["responsible_participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      service_guide_qualifications: {
        Row: {
          guide_id: string
          qualified_at: string | null
          service_id: string
        }
        ComputedFields: never
        Insert: {
          guide_id: string
          qualified_at?: string | null
          service_id: string
        }
        Update: {
          guide_id?: string
          qualified_at?: string | null
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_guide_qualifications_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_guide_qualifications_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          key: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_manual: boolean | null
          notes: string | null
          plan: string
          plan_type: string | null
          product_id: string | null
          provider: string
          started_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_manual?: boolean | null
          notes?: string | null
          plan?: string
          plan_type?: string | null
          product_id?: string | null
          provider?: string
          started_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_manual?: boolean | null
          notes?: string | null
          plan?: string
          plan_type?: string | null
          product_id?: string | null
          provider?: string
          started_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          category: string
          description: string | null
          id: string
          is_secret: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category: string
          description?: string | null
          id?: string
          is_secret?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          category?: string
          description?: string | null
          id?: string
          is_secret?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_achievements: {
        Row: {
          achievement_id: string | null
          id: string
          unlocked_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          achievement_id?: string | null
          id?: string
          unlocked_at?: string | null
          user_id?: string | null
        }
        Update: {
          achievement_id?: string | null
          id?: string
          unlocked_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity_logs: {
        Row: {
          action_data: Json | null
          action_type: string
          created_at: string
          id: string
          performed_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_data?: Json | null
          action_type: string
          created_at?: string
          id?: string
          performed_by?: string | null
          user_id: string
        }
        Update: {
          action_data?: Json | null
          action_type?: string
          created_at?: string
          id?: string
          performed_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_feedback: {
        Row: {
          content_id: string | null
          created_at: string
          game_id: string | null
          id: string
          message: string
          page_url: string | null
          report_type: string | null
          status: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          message: string
          page_url?: string | null
          report_type?: string | null
          status?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          message?: string
          page_url?: string | null
          report_type?: string | null
          status?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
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
      vendors: {
        Row: {
          address: string | null
          avatar_url: string | null
          city: string | null
          company: string | null
          country: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean | null
          name: string
          notes: string | null
          phone: string | null
          rating: number | null
          rating_communication: number | null
          rating_flexibility: number | null
          rating_price: number | null
          rating_punctuality: number | null
          rating_quality: number | null
          specialization: string[] | null
          tags: string[] | null
          type: string
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          notes?: string | null
          phone?: string | null
          rating?: number | null
          rating_communication?: number | null
          rating_flexibility?: number | null
          rating_price?: number | null
          rating_punctuality?: number | null
          rating_quality?: number | null
          specialization?: string[] | null
          tags?: string[] | null
          type?: string
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          notes?: string | null
          phone?: string | null
          rating?: number | null
          rating_communication?: number | null
          rating_flexibility?: number | null
          rating_price?: number | null
          rating_punctuality?: number | null
          rating_quality?: number | null
          specialization?: string[] | null
          tags?: string[] | null
          type?: string
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      voucher_redemptions: {
        Row: {
          id: string
          redeemed_at: string | null
          subscription_id: string | null
          user_id: string
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          redeemed_at?: string | null
          subscription_id?: string | null
          user_id: string
          voucher_id: string
        }
        Update: {
          id?: string
          redeemed_at?: string | null
          subscription_id?: string | null
          user_id?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_redemptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_redemptions_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      vouchers: {
        Row: {
          code: string
          created_at: string | null
          created_by: string | null
          discount_type: string
          discount_value: number | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          stripe_coupon_id: string | null
          used_count: number | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          created_by?: string | null
          discount_type: string
          discount_value?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          stripe_coupon_id?: string | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          created_by?: string | null
          discount_type?: string
          discount_value?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          stripe_coupon_id?: string | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      agency_booking_calendar: {
        Row: {
          agency_id: string | null
          agency_notes: string | null
          agency_payout_cents: number | null
          assigned_guide_id: string | null
          assigned_guide_name: string | null
          assigned_team_member_email: string | null
          assigned_team_member_id: string | null
          assigned_team_member_role: string | null
          booking_date: string | null
          booking_number: string | null
          booking_time: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_notes: string | null
          customer_phone: string | null
          id: string | null
          is_manual: boolean | null
          participant_count: number | null
          service_category: string | null
          service_id: string | null
          service_title: string | null
          source: string | null
          status: Database["public"]["Enums"]["booking_status"] | null
          total_price_cents: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_bookings_assigned_guide_id_fkey"
            columns: ["assigned_guide_id"]
            isOneToOne: false
            referencedRelation: "agency_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_assigned_team_member_id_fkey"
            columns: ["assigned_team_member_id"]
            isOneToOne: false
            referencedRelation: "agency_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_cancellation_rates: {
        Row: {
          agency_cancels_30d: number | null
          agency_id: string | null
          agency_name: string | null
          cancel_rate_30d: number | null
          risk_level: string | null
          total_bookings_30d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      agency_earnings_monthly: {
        Row: {
          agency_id: string | null
          bookings_count: number | null
          earnings_cents: number | null
          month: string | null
          participants: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      agency_earnings_summary: {
        Row: {
          agency_id: string | null
          cancelled_count: number | null
          completed_count: number | null
          confirmed_count: number | null
          earnings_last_month_cents: number | null
          earnings_mtd_cents: number | null
          earnings_total_cents: number | null
          paid_bookings_count: number | null
          participants_total: number | null
          pending_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
      agency_top_services: {
        Row: {
          agency_id: string | null
          booking_count: number | null
          participants_total: number | null
          revenue_cents: number | null
          service_id: string | null
          service_title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_balance_view: {
        Row: {
          event_id: string | null
          net_balance: number | null
          participant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard: {
        Row: {
          best_score: number | null
          best_streak: number | null
          display_name: string | null
          game_id: string | null
          games_won: number | null
          rank: number | null
          total_score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      marketplace_bookings_zero_paid: {
        Row: {
          agency_id: string | null
          booking_number: string | null
          created_at: string | null
          customer_email: string | null
          customer_id: string | null
          id: string | null
          service_id: string | null
          service_title: string | null
          status: Database["public"]["Enums"]["booking_status"] | null
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          total_price_cents: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bookings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
          {
            foreignKeyName: "marketplace_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_slot_availability: {
        Row: {
          booking_date: string | null
          booking_time: string | null
          groups_booked: number | null
          participants_booked: number | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "marketplace_services"
            referencedColumns: ["id"]
          },
        ]
      }
      v_agency_ai_performance: {
        Row: {
          agency_id: string | null
          agency_name: string | null
          agency_slug: string | null
          attributed_bookings: number | null
          attributed_revenue_cents: number | null
          clicks: number | null
          ctr: number | null
          impressions: number | null
          last_event_at: string | null
          marketplace_tier: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_ai_events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_ai_events_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cancellation_rates"
            referencedColumns: ["agency_id"]
          },
        ]
      }
    }
    Functions: {
      my_party_pass: { Args: Record<never, never>; Returns: Json }
      register_agenda_device: { Args: { p_installation: string; p_platform: string; p_token: string; p_locale: string; p_planned: Json }; Returns: undefined }
      revoke_agenda_device: { Args: { p_installation: string }; Returns: undefined }
      agency_risk_level: { Args: { p_agency_id: string }; Returns: string }
      can_access_event_board: {
        Args: { _event_id: string; _user_id: string }
        Returns: boolean
      }
      controller_party_apply_claims: {
        Args: { target_party: string }
        Returns: undefined
      }
      controller_party_avatars: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      controller_party_colors: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      controller_party_name: { Args: { raw: string }; Returns: string }
      controller_party_pick: {
        Args: {
          choices: string[]
          error_code: string
          requested: string
          used: string[]
        }
        Returns: string
      }
      controller_party_rekey: {
        Args: { new_player: string; old_player: string; target_party: string }
        Returns: undefined
      }
      controller_party_request: {
        Args: { action: string; code?: string; payload?: Json }
        Returns: Json
      }
      controller_party_snapshot: { Args: { party_id: string }; Returns: Json }
      controller_party_upgrade: { Args: { payload: Json }; Returns: Json }
      controller_web_guest: {
        Args: { action: string; code: string; payload: Json }
        Returns: Json
      }
      create_manual_booking: {
        Args: {
          p_agency_id: string
          p_assigned_guide_id?: string
          p_assigned_team_member_id?: string
          p_booking_date: string
          p_booking_time: string
          p_customer_email: string
          p_customer_name: string
          p_customer_notes?: string
          p_customer_phone?: string
          p_participant_count: number
          p_service_id: string
          p_unit_price_cents?: number
        }
        Returns: string
      }
      current_user_verified_email: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_affiliate_id: { Args: { _user_id: string }; Returns: string }
      get_public_booking: {
        Args: { p_booking_number: string; p_token?: string }
        Returns: Json
      }
      get_user_agency_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_affiliate_balance: {
        Args: { p_affiliate_id: string; p_amount: number }
        Returns: undefined
      }
      increment_voucher_used_count: {
        Args: { p_max_uses: number; p_voucher_id: string }
        Returns: undefined
      }
      is_affiliate: { Args: { _user_id: string }; Returns: boolean }
      is_agency_admin: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      is_agency_member:
        | { Args: { _agency_id: string; _user_id: string }; Returns: boolean }
        | { Args: { p_agency_id: string }; Returns: boolean }
      is_event_organizer: {
        Args: { _event_id: string; _user_id: string }
        Returns: boolean
      }
      is_event_participant: {
        Args: { _event_id: string; _user_id: string }
        Returns: boolean
      }
      is_premium: { Args: { _user_id: string }; Returns: boolean }
      log_admin_action: {
        Args: {
          p_action: string
          p_metadata?: Json
          p_target_id?: string
          p_target_type?: string
        }
        Returns: string
      }
      party_mood: {
        Args: {
          p_choice?: string
          p_code: string
          p_match: string
          p_web?: Json
        }
        Returns: Json
      }
      party_request_before_phones: {
        Args: { action: string; code?: string; payload?: Json }
        Returns: Json
      }
      party_server_now: { Args: Record<PropertyKey, never>; Returns: string }
      party_snapshot_before_phones: {
        Args: { party_id: string }
        Returns: Json
      }
      party_upgrade_before_phones: { Args: { payload: Json }; Returns: Json }
      party_web_before_phones: {
        Args: { action: string; code: string; payload: Json }
        Returns: Json
      }
      simplified_debts: {
        Args: { p_event_id: string }
        Returns: {
          amount: number
          from_participant_id: string
          to_participant_id: string
        }[]
      }
    }
    Enums: {
      affiliate_status: "pending" | "active" | "suspended" | "terminated"
      affiliate_tier: "bronze" | "silver" | "gold" | "platinum"
      app_role:
        | "admin"
        | "organizer"
        | "member"
        | "agency"
        | "affiliate"
        | "moderator"
        | "influencer"
      booking_status:
        | "pending_payment"
        | "pending_confirmation"
        | "confirmed"
        | "in_progress"
        | "completed"
        | "cancelled_by_customer"
        | "cancelled_by_agency"
        | "refunded"
        | "disputed"
        | "no_show"
      commission_status: "pending" | "approved" | "paid" | "cancelled"
      commission_type: "percentage" | "fixed"
      event_status: "draft" | "planning" | "active" | "completed" | "cancelled"
      event_type: "bachelor" | "bachelorette" | "birthday" | "trip" | "other"
      expense_category:
        | "transport"
        | "accommodation"
        | "activities"
        | "food"
        | "drinks"
        | "gifts"
        | "other"
      listing_status:
        | "draft"
        | "pending_review"
        | "approved"
        | "rejected"
        | "suspended"
        | "archived"
      participant_role: "organizer" | "guest"
      participant_status: "invited" | "confirmed" | "declined" | "maybe"
      payout_method: "bank_transfer" | "paypal" | "stripe"
      payout_status: "pending" | "processing" | "completed" | "failed"
      split_type: "equal" | "custom" | "percentage" | "shares"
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
      affiliate_status: ["pending", "active", "suspended", "terminated"],
      affiliate_tier: ["bronze", "silver", "gold", "platinum"],
      app_role: [
        "admin",
        "organizer",
        "member",
        "agency",
        "affiliate",
        "moderator",
        "influencer",
      ],
      booking_status: [
        "pending_payment",
        "pending_confirmation",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled_by_customer",
        "cancelled_by_agency",
        "refunded",
        "disputed",
        "no_show",
      ],
      commission_status: ["pending", "approved", "paid", "cancelled"],
      commission_type: ["percentage", "fixed"],
      event_status: ["draft", "planning", "active", "completed", "cancelled"],
      event_type: ["bachelor", "bachelorette", "birthday", "trip", "other"],
      expense_category: [
        "transport",
        "accommodation",
        "activities",
        "food",
        "drinks",
        "gifts",
        "other",
      ],
      listing_status: [
        "draft",
        "pending_review",
        "approved",
        "rejected",
        "suspended",
        "archived",
      ],
      participant_role: ["organizer", "guest"],
      participant_status: ["invited", "confirmed", "declined", "maybe"],
      payout_method: ["bank_transfer", "paypal", "stripe"],
      payout_status: ["pending", "processing", "completed", "failed"],
      split_type: ["equal", "custom", "percentage", "shares"],
    },
  },
} as const
