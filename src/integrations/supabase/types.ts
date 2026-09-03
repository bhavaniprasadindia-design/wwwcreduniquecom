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
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string
          surface: string
          user_id: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          session_id: string
          surface?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string
          surface?: string
          user_id?: string | null
        }
        Relationships: []
      }
      credit_resolution_counters: {
        Row: {
          last_seq: number
          year: number
        }
        Insert: {
          last_seq?: number
          year: number
        }
        Update: {
          last_seq?: number
          year?: number
        }
        Relationships: []
      }
      credit_resolution_requests: {
        Row: {
          ack_sent_at: string | null
          case_reference: string | null
          city: string | null
          consent: boolean
          contact_number: string
          created_at: string
          credit_challenges: string[] | null
          credit_score_range: string | null
          email_address: string
          email_notified_at: string | null
          employment_type: string | null
          full_name: string
          funding_objective: string | null
          has_overdues: boolean | null
          id: string
          landing_page: string | null
          lead_priority: string | null
          meta_event_id: string | null
          monthly_income_range: string | null
          occupation: string | null
          preferred_contact_time: string | null
          referrer: string | null
          report_path: string | null
          sheet_synced_at: string | null
          status: string
          updated_at: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          ack_sent_at?: string | null
          case_reference?: string | null
          city?: string | null
          consent?: boolean
          contact_number: string
          created_at?: string
          credit_challenges?: string[] | null
          credit_score_range?: string | null
          email_address: string
          email_notified_at?: string | null
          employment_type?: string | null
          full_name: string
          funding_objective?: string | null
          has_overdues?: boolean | null
          id?: string
          landing_page?: string | null
          lead_priority?: string | null
          meta_event_id?: string | null
          monthly_income_range?: string | null
          occupation?: string | null
          preferred_contact_time?: string | null
          referrer?: string | null
          report_path?: string | null
          sheet_synced_at?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          ack_sent_at?: string | null
          case_reference?: string | null
          city?: string | null
          consent?: boolean
          contact_number?: string
          created_at?: string
          credit_challenges?: string[] | null
          credit_score_range?: string | null
          email_address?: string
          email_notified_at?: string | null
          employment_type?: string | null
          full_name?: string
          funding_objective?: string | null
          has_overdues?: boolean | null
          id?: string
          landing_page?: string | null
          lead_priority?: string | null
          meta_event_id?: string | null
          monthly_income_range?: string | null
          occupation?: string | null
          preferred_contact_time?: string | null
          referrer?: string | null
          report_path?: string | null
          sheet_synced_at?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      leads: {
        Row: {
          ack_sent_at: string | null
          chat_tracked_at: string | null
          contact_number: string
          created_at: string
          email_address: string
          email_notified_at: string | null
          full_name: string
          id: string
          lead_source: string
          meta_event_id: string | null
          notes: string | null
          session_id: string | null
          sheet_synced_at: string | null
          source_page: string | null
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string
        }
        Insert: {
          ack_sent_at?: string | null
          chat_tracked_at?: string | null
          contact_number: string
          created_at?: string
          email_address: string
          email_notified_at?: string | null
          full_name: string
          id?: string
          lead_source?: string
          meta_event_id?: string | null
          notes?: string | null
          session_id?: string | null
          sheet_synced_at?: string | null
          source_page?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
        }
        Update: {
          ack_sent_at?: string | null
          chat_tracked_at?: string | null
          contact_number?: string
          created_at?: string
          email_address?: string
          email_notified_at?: string | null
          full_name?: string
          id?: string
          lead_source?: string
          meta_event_id?: string | null
          notes?: string | null
          session_id?: string | null
          sheet_synced_at?: string | null
          source_page?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
        }
        Relationships: []
      }
      meta_lead_sync_state: {
        Row: {
          lead_id: string | null
          meta_lead_id: string
          source_sheet: string
          synced_at: string
        }
        Insert: {
          lead_id?: string | null
          meta_lead_id: string
          source_sheet: string
          synced_at?: string
        }
        Update: {
          lead_id?: string | null
          meta_lead_id?: string
          source_sheet?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_lead_sync_state_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_asset_activity_log: {
        Row: {
          action: string
          asset_id: string
          created_at: string
          created_by: string | null
          details: Json
          id: string
        }
        Insert: {
          action: string
          asset_id: string
          created_at?: string
          created_by?: string | null
          details?: Json
          id?: string
        }
        Update: {
          action?: string
          asset_id?: string
          created_at?: string
          created_by?: string | null
          details?: Json
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_asset_activity_log_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "studio_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_assets: {
        Row: {
          aspect: string | null
          asset_type: string
          created_at: string
          created_by: string | null
          creative_type: string | null
          director_pass: boolean | null
          director_report: Json | null
          director_reviewed_at: string | null
          director_score: number | null
          director_status: string
          file_deleted_at: string | null
          height: number | null
          id: string
          metadata: Json
          mime_type: string | null
          original_name: string | null
          post_id: string | null
          prompt: string | null
          publish_checked_at: string | null
          publish_error: string | null
          publish_public_url: string | null
          publish_status: string
          published_at: string | null
          review_status: string
          scheduled_at: string | null
          size_bytes: number | null
          source: string
          storage_path: string
          title: string | null
          visual_brief: Json | null
          width: number | null
        }
        Insert: {
          aspect?: string | null
          asset_type?: string
          created_at?: string
          created_by?: string | null
          creative_type?: string | null
          director_pass?: boolean | null
          director_report?: Json | null
          director_reviewed_at?: string | null
          director_score?: number | null
          director_status?: string
          file_deleted_at?: string | null
          height?: number | null
          id?: string
          metadata?: Json
          mime_type?: string | null
          original_name?: string | null
          post_id?: string | null
          prompt?: string | null
          publish_checked_at?: string | null
          publish_error?: string | null
          publish_public_url?: string | null
          publish_status?: string
          published_at?: string | null
          review_status?: string
          scheduled_at?: string | null
          size_bytes?: number | null
          source?: string
          storage_path: string
          title?: string | null
          visual_brief?: Json | null
          width?: number | null
        }
        Update: {
          aspect?: string | null
          asset_type?: string
          created_at?: string
          created_by?: string | null
          creative_type?: string | null
          director_pass?: boolean | null
          director_report?: Json | null
          director_reviewed_at?: string | null
          director_score?: number | null
          director_status?: string
          file_deleted_at?: string | null
          height?: number | null
          id?: string
          metadata?: Json
          mime_type?: string | null
          original_name?: string | null
          post_id?: string | null
          prompt?: string | null
          publish_checked_at?: string | null
          publish_error?: string | null
          publish_public_url?: string | null
          publish_status?: string
          published_at?: string | null
          review_status?: string
          scheduled_at?: string | null
          size_bytes?: number | null
          source?: string
          storage_path?: string
          title?: string | null
          visual_brief?: Json | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_assets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "studio_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_assets_library: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          emoji: string | null
          id: string
          is_active: boolean
          is_favorite: boolean
          meta: Json
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          emoji?: string | null
          id?: string
          is_active?: boolean
          is_favorite?: boolean
          meta?: Json
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          emoji?: string | null
          id?: string
          is_active?: boolean
          is_favorite?: boolean
          meta?: Json
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      studio_brand_profile: {
        Row: {
          brand_voice: string
          colors: Json
          created_at: string
          created_by: string | null
          cta_library: Json
          disclaimer: string
          email: string
          fonts: Json
          footer_text: string
          human_image_style: string
          icon_style: string
          id: string
          layout_style: string
          logo_horizontal_path: string | null
          logo_path: string | null
          logo_white_horizontal_path: string | null
          logo_white_path: string | null
          phone: string
          qr_path: string | null
          social_links: Json
          updated_at: string
          watermark_path: string | null
          website: string
        }
        Insert: {
          brand_voice?: string
          colors?: Json
          created_at?: string
          created_by?: string | null
          cta_library?: Json
          disclaimer?: string
          email?: string
          fonts?: Json
          footer_text?: string
          human_image_style?: string
          icon_style?: string
          id?: string
          layout_style?: string
          logo_horizontal_path?: string | null
          logo_path?: string | null
          logo_white_horizontal_path?: string | null
          logo_white_path?: string | null
          phone?: string
          qr_path?: string | null
          social_links?: Json
          updated_at?: string
          watermark_path?: string | null
          website?: string
        }
        Update: {
          brand_voice?: string
          colors?: Json
          created_at?: string
          created_by?: string | null
          cta_library?: Json
          disclaimer?: string
          email?: string
          fonts?: Json
          footer_text?: string
          human_image_style?: string
          icon_style?: string
          id?: string
          layout_style?: string
          logo_horizontal_path?: string | null
          logo_path?: string | null
          logo_white_horizontal_path?: string | null
          logo_white_path?: string | null
          phone?: string
          qr_path?: string | null
          social_links?: Json
          updated_at?: string
          watermark_path?: string | null
          website?: string
        }
        Relationships: []
      }
      studio_calendar_themes: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          is_active: boolean
          theme: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          is_active?: boolean
          theme: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          is_active?: boolean
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_campaigns: {
        Row: {
          brief: Json | null
          created_at: string
          created_by: string
          health: Json | null
          id: string
          inputs: Json
          name: string
          objective: string
          priority: string
          recommendation: string | null
          stages: Json
          status: string
          trend_report_id: string | null
          updated_at: string
        }
        Insert: {
          brief?: Json | null
          created_at?: string
          created_by: string
          health?: Json | null
          id?: string
          inputs?: Json
          name: string
          objective: string
          priority?: string
          recommendation?: string | null
          stages?: Json
          status?: string
          trend_report_id?: string | null
          updated_at?: string
        }
        Update: {
          brief?: Json | null
          created_at?: string
          created_by?: string
          health?: Json | null
          id?: string
          inputs?: Json
          name?: string
          objective?: string
          priority?: string
          recommendation?: string | null
          stages?: Json
          status?: string
          trend_report_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      studio_custom_topics: {
        Row: {
          created_at: string
          created_by: string
          id: string
          product_line: string
          topic: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          product_line: string
          topic: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          product_line?: string
          topic?: string
        }
        Relationships: []
      }
      studio_knowledge_base: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          entry_type: string
          id: string
          is_active: boolean
          metadata: Json
          title: string
          updated_at: string
        }
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          entry_type?: string
          id?: string
          is_active?: boolean
          metadata?: Json
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          entry_type?: string
          id?: string
          is_active?: boolean
          metadata?: Json
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_landing_hero: {
        Row: {
          asset_id: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          asset_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          asset_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_landing_hero_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "studio_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_lessons_learned: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          rule_text: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          rule_text: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          rule_text?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_platform_connections: {
        Row: {
          auto_publish: boolean
          created_at: string
          credentials_encrypted: string | null
          field_names: string[]
          id: string
          identity: string | null
          last_error: string | null
          last_tested_at: string | null
          platform: string
          status: string
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          auto_publish?: boolean
          created_at?: string
          credentials_encrypted?: string | null
          field_names?: string[]
          id?: string
          identity?: string | null
          last_error?: string | null
          last_tested_at?: string | null
          platform: string
          status?: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          auto_publish?: boolean
          created_at?: string
          credentials_encrypted?: string | null
          field_names?: string[]
          id?: string
          identity?: string | null
          last_error?: string | null
          last_tested_at?: string | null
          platform?: string
          status?: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      studio_post_metrics: {
        Row: {
          clicks: number
          comments: number
          created_at: string
          id: string
          impressions: number
          leads_count: number
          likes: number
          notes: string | null
          platform: string | null
          post_id: string | null
          reach: number
          recorded_at: string
          shares: number
          updated_at: string
        }
        Insert: {
          clicks?: number
          comments?: number
          created_at?: string
          id?: string
          impressions?: number
          leads_count?: number
          likes?: number
          notes?: string | null
          platform?: string | null
          post_id?: string | null
          reach?: number
          recorded_at?: string
          shares?: number
          updated_at?: string
        }
        Update: {
          clicks?: number
          comments?: number
          created_at?: string
          id?: string
          impressions?: number
          leads_count?: number
          likes?: number
          notes?: string | null
          platform?: string | null
          post_id?: string | null
          reach?: number
          recorded_at?: string
          shares?: number
          updated_at?: string
        }
        Relationships: []
      }
      studio_posts: {
        Row: {
          asset_ids: string[]
          campaign_id: string | null
          campaign_name: string | null
          created_at: string
          created_by: string | null
          cta_label: string | null
          destination_url: string | null
          format: string | null
          id: string
          language: string
          platforms: string[]
          review_notes: string | null
          schedule_at: string | null
          source_post_id: string | null
          status: string
          theme: string | null
          title: string
          trend_report_id: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          variants: Json
        }
        Insert: {
          asset_ids?: string[]
          campaign_id?: string | null
          campaign_name?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          destination_url?: string | null
          format?: string | null
          id?: string
          language?: string
          platforms?: string[]
          review_notes?: string | null
          schedule_at?: string | null
          source_post_id?: string | null
          status?: string
          theme?: string | null
          title?: string
          trend_report_id?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          variants?: Json
        }
        Update: {
          asset_ids?: string[]
          campaign_id?: string | null
          campaign_name?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          destination_url?: string | null
          format?: string | null
          id?: string
          language?: string
          platforms?: string[]
          review_notes?: string | null
          schedule_at?: string | null
          source_post_id?: string | null
          status?: string
          theme?: string | null
          title?: string
          trend_report_id?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          variants?: Json
        }
        Relationships: []
      }
      studio_publish_log: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          detail: Json
          id: string
          platform: string | null
          post_id: string | null
          status: string | null
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          detail?: Json
          id?: string
          platform?: string | null
          post_id?: string | null
          status?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          detail?: Json
          id?: string
          platform?: string | null
          post_id?: string | null
          status?: string | null
        }
        Relationships: []
      }
      studio_publish_targets: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          id: string
          last_attempt_at: string | null
          max_attempts: number
          mode: string
          payload: Json
          permalink: string | null
          platform: string
          platform_post_id: string | null
          post_id: string
          scheduled_at: string | null
          status: string
          tracked_url: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          mode?: string
          payload?: Json
          permalink?: string | null
          platform: string
          platform_post_id?: string | null
          post_id: string
          scheduled_at?: string | null
          status?: string
          tracked_url?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          mode?: string
          payload?: Json
          permalink?: string | null
          platform?: string
          platform_post_id?: string | null
          post_id?: string
          scheduled_at?: string | null
          status?: string
          tracked_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_publish_targets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "studio_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_source_photos: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          last_repurposed_at: string | null
          origin: string
          origin_asset_id: string | null
          repurpose_count: number
          storage_path: string
          title: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          last_repurposed_at?: string | null
          origin?: string
          origin_asset_id?: string | null
          repurpose_count?: number
          storage_path: string
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          last_repurposed_at?: string | null
          origin?: string
          origin_asset_id?: string | null
          repurpose_count?: number
          storage_path?: string
          title?: string | null
        }
        Relationships: []
      }
      studio_trend_reports: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_favorite: boolean
          params: Json
          raw_signals: Json
          recommendations: Json
          report: Json
          source: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_favorite?: boolean
          params?: Json
          raw_signals?: Json
          recommendations?: Json
          report?: Json
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_favorite?: boolean
          params?: Json
          raw_signals?: Json
          recommendations?: Json
          report?: Json
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_website_gallery: {
        Row: {
          added_at: string
          added_by: string | null
          asset_id: string
          id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          asset_id: string
          id?: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          asset_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_website_gallery_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: true
            referencedRelation: "studio_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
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
      whatsapp_file_events: {
        Row: {
          created_at: string
          id: string
          replied_at: string | null
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          replied_at?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          replied_at?: string | null
          session_id?: string
        }
        Relationships: []
      }
      whatsapp_timing_log: {
        Row: {
          created_at: string
          duration_ms: number
          generated_at: string | null
          id: string
          kind: string
          path: string
          received_at: string
          responded_at: string
          session_id: string
        }
        Insert: {
          created_at?: string
          duration_ms: number
          generated_at?: string | null
          id?: string
          kind: string
          path?: string
          received_at: string
          responded_at: string
          session_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number
          generated_at?: string | null
          id?: string
          kind?: string
          path?: string
          received_at?: string
          responded_at?: string
          session_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      studio_website_gallery_public: {
        Row: {
          added_at: string | null
          asset_id: string | null
          id: string | null
        }
        Insert: {
          added_at?: string | null
          asset_id?: string | null
          id?: string | null
        }
        Update: {
          added_at?: string | null
          asset_id?: string | null
          id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_website_gallery_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: true
            referencedRelation: "studio_assets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "staff"
      lead_status: "new" | "contacted" | "qualified" | "converted" | "closed"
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
      app_role: ["admin", "staff"],
      lead_status: ["new", "contacted", "qualified", "converted", "closed"],
    },
  },
} as const
