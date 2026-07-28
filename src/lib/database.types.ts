export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          device_info: string | null
          device_type: string | null
          id: string
          ip_address: string | null
          last_active: string
          logged_in_at: string
          store_id: number | null
          user_id: string
          user_name: string
        }
        Insert: {
          device_info?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          last_active?: string
          logged_in_at?: string
          store_id?: number | null
          user_id: string
          user_name: string
        }
        Update: {
          device_info?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          last_active?: string
          logged_in_at?: string
          store_id?: number | null
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action_type: string
          created_at: string
          id: string
          new_value: Json | null
          old_value: Json | null
          performed_by: string | null
          target_id: string | null
        }
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
          target_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
          target_id?: string | null
        }
        Relationships: []
      }
      app_users: {
        Row: {
          id: string
          initials: string
          name: string
          role: string
          store_id: number | null
          region: string | null
        }
        Insert: {
          id: string
          initials: string
          name: string
          role: string
          store_id?: number | null
          region?: string | null
        }
        Update: {
          id?: string
          initials?: string
          name?: string
          role?: string
          store_id?: number | null
          region?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_users_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          detail: string | null
          id: string
          store_id: number | null
          user_name: string | null
        }
        Insert: {
          action: string
          created_at?: string
          detail?: string | null
          id?: string
          store_id?: number | null
          user_name?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          detail?: string | null
          id?: string
          store_id?: number | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_deposits: {
        Row: {
          amount: number
          created_at: string
          day_of_week: string | null
          deposit_date: string
          deposit_time: string
          id: string
          notes: string | null
          personnel_name: string
          recorded_by: string | null
          store_id: number
        }
        Insert: {
          amount: number
          created_at?: string
          day_of_week?: string | null
          deposit_date?: string
          deposit_time?: string
          id?: string
          notes?: string | null
          personnel_name: string
          recorded_by?: string | null
          store_id: number
        }
        Update: {
          amount?: number
          created_at?: string
          day_of_week?: string | null
          deposit_date?: string
          deposit_time?: string
          id?: string
          notes?: string | null
          personnel_name?: string
          recorded_by?: string | null
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_deposits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          credit_limit: number
          id: string
          name: string
          outstanding: number
          phone: string | null
          store_id: number
        }
        Insert: {
          credit_limit?: number
          id?: string
          name: string
          outstanding?: number
          phone?: string | null
          store_id: number
        }
        Update: {
          credit_limit?: number
          id?: string
          name?: string
          outstanding?: number
          phone?: string | null
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_cash: {
        Row: {
          closing_cash: number
          created_at: string
          date: string
          id: string
          opening_cash: number
          store_id: number
          total_expenses: number
          total_sales: number
        }
        Insert: {
          closing_cash?: number
          created_at?: string
          date?: string
          id?: string
          opening_cash?: number
          store_id: number
          total_expenses?: number
          total_sales?: number
        }
        Update: {
          closing_cash?: number
          created_at?: string
          date?: string
          id?: string
          opening_cash?: number
          store_id?: number
          total_expenses?: number
          total_sales?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_cash_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_bills: {
        Row: {
          created_at: string
          customer_name: string | null
          id: string
          items: Json
          store_id: number
          total: number
        }
        Insert: {
          created_at?: string
          customer_name?: string | null
          id: string
          items: Json
          store_id: number
          total: number
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          id?: string
          items?: Json
          store_id?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "draft_bills_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          description: string | null
          id: string
          recorded_by: string | null
          store_id: number
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          recorded_by?: string | null
          store_id: number
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          recorded_by?: string | null
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      ghost_stock: {
        Row: {
          expected_qty: number
          ghost_qty: number
          id: string
          physical_count: number
          product_id: string
          recorded_at: string
          recorded_by: string | null
          shift_id: string | null
          store_id: number
        }
        Insert: {
          expected_qty?: number
          ghost_qty?: number
          id?: string
          physical_count?: number
          product_id: string
          recorded_at?: string
          recorded_by?: string | null
          shift_id?: string | null
          store_id: number
        }
        Update: {
          expected_qty?: number
          ghost_qty?: number
          id?: string
          physical_count?: number
          product_id?: string
          recorded_at?: string
          recorded_by?: string | null
          shift_id?: string | null
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "ghost_stock_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ghost_stock_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ghost_stock_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          low_threshold: number | null
          product_id: string
          qty: number
          store_id: number
        }
        Insert: {
          low_threshold?: number | null
          product_id: string
          qty?: number
          store_id: number
        }
        Update: {
          low_threshold?: number | null
          product_id?: string
          qty?: number
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          id: string
          invoice_id: string
          item_disc: number
          line_ex_vat: number
          line_total: number
          line_vat: number
          product_id: string
          product_name: string
          qty: number
          unit: string
          unit_cost: number
          unit_price: number
        }
        Insert: {
          id?: string
          invoice_id: string
          item_disc?: number
          line_ex_vat: number
          line_total: number
          line_vat: number
          product_id: string
          product_name: string
          qty: number
          unit: string
          unit_cost: number
          unit_price: number
        }
        Update: {
          id?: string
          invoice_id?: string
          item_disc?: number
          line_ex_vat?: number
          line_total?: number
          line_vat?: number
          product_id?: string
          product_name?: string
          qty?: number
          unit?: string
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          balance: number
          bill_disc: number
          correction_of: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string
          date: string
          id: string
          is_correction: boolean | null
          paid: number
          pay_mode: string
          status: string
          store_id: number
          total: number
          total_ex_vat: number
          total_vat: number
          vat_applied: boolean
          voided: boolean
          voided_at: string | null
        }
        Insert: {
          balance?: number
          bill_disc?: number
          correction_of?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string
          date?: string
          id: string
          is_correction?: boolean | null
          paid?: number
          pay_mode: string
          status: string
          store_id: number
          total: number
          total_ex_vat: number
          total_vat: number
          vat_applied?: boolean
          voided?: boolean
          voided_at?: string | null
        }
        Update: {
          balance?: number
          bill_disc?: number
          correction_of?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string
          date?: string
          id?: string
          is_correction?: boolean | null
          paid?: number
          pay_mode?: string
          status?: string
          store_id?: number
          total?: number
          total_ex_vat?: number
          total_vat?: number
          vat_applied?: boolean
          voided?: boolean
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      login_records: {
        Row: {
          action: string
          created_at: string
          detail: string | null
          device_type: string | null
          duration_minutes: number | null
          id: string
          ip_address: string | null
          store_id: number | null
          user_id: string
          user_name: string
        }
        Insert: {
          action?: string
          created_at?: string
          detail?: string | null
          device_type?: string | null
          duration_minutes?: number | null
          id?: string
          ip_address?: string | null
          store_id?: number | null
          user_id: string
          user_name: string
        }
        Update: {
          action?: string
          created_at?: string
          detail?: string | null
          device_type?: string | null
          duration_minutes?: number | null
          id?: string
          ip_address?: string | null
          store_id?: number | null
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      low_stock_levels: {
        Row: {
          product_id: string
          store_id: number
          threshold: number
        }
        Insert: {
          product_id: string
          store_id: number
          threshold: number
        }
        Update: {
          product_id?: string
          store_id?: number
          threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "low_stock_levels_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "low_stock_levels_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      po_items: {
        Row: {
          id: string
          line_total: number
          po_id: string
          product_id: string
          product_name: string
          qty: number
          unit_cost: number
        }
        Insert: {
          id?: string
          line_total: number
          po_id: string
          product_id: string
          product_name: string
          qty: number
          unit_cost: number
        }
        Update: {
          id?: string
          line_total?: number
          po_id?: string
          product_id?: string
          product_name?: string
          qty?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "po_items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "po_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          cat: string
          cost: number
          id: string
          low_stock: number
          name: string
          piece_price: number | null
          price: number
          unit: string
        }
        Insert: {
          cat: string
          cost: number
          id: string
          low_stock?: number
          name: string
          piece_price?: number | null
          price: number
          unit: string
        }
        Update: {
          cat?: string
          cost?: number
          id?: string
          low_stock?: number
          name?: string
          piece_price?: number | null
          price?: number
          unit?: string
        }
        Relationships: []
      }
      purchase_orders: {
        Row: {
          created_at: string
          date: string
          id: string
          status: string
          store_id: number
          supplier_name: string
          total: number
        }
        Insert: {
          created_at?: string
          date?: string
          id: string
          status: string
          store_id: number
          supplier_name: string
          total: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          status?: string
          store_id?: number
          supplier_name?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      returns: {
        Row: {
          created_at: string
          customer_name: string
          date: string
          id: string
          invoice_id: string | null
          items: Json
          processed_by: string | null
          reason: string | null
          store_id: number
          total: number
        }
        Insert: {
          created_at?: string
          customer_name?: string
          date?: string
          id: string
          invoice_id?: string | null
          items?: Json
          processed_by?: string | null
          reason?: string | null
          store_id: number
          total?: number
        }
        Update: {
          created_at?: string
          customer_name?: string
          date?: string
          id?: string
          invoice_id?: string | null
          items?: Json
          processed_by?: string | null
          reason?: string | null
          store_id?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "returns_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_edit_audit_log: {
        Row: {
          approved_by: string | null
          cash_delta: number | null
          created_at: string
          edit_request_id: string | null
          id: string
          inventory_delta: Json | null
          new_sale_id: string | null
          original_sale_id: string | null
          reposted_at: string | null
          reversed_at: string | null
          store_id: number | null
        }
        Insert: {
          approved_by?: string | null
          cash_delta?: number | null
          created_at?: string
          edit_request_id?: string | null
          id?: string
          inventory_delta?: Json | null
          new_sale_id?: string | null
          original_sale_id?: string | null
          reposted_at?: string | null
          reversed_at?: string | null
          store_id?: number | null
        }
        Update: {
          approved_by?: string | null
          cash_delta?: number | null
          created_at?: string
          edit_request_id?: string | null
          id?: string
          inventory_delta?: Json | null
          new_sale_id?: string | null
          original_sale_id?: string | null
          reposted_at?: string | null
          reversed_at?: string | null
          store_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_edit_audit_log_edit_request_id_fkey"
            columns: ["edit_request_id"]
            isOneToOne: false
            referencedRelation: "sale_edit_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_edit_audit_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_edit_requests: {
        Row: {
          created_at: string
          id: string
          original_data: Json
          reason: string
          requested_by: string | null
          requested_data: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sale_id: string
          status: string
          store_id: number
        }
        Insert: {
          created_at?: string
          id?: string
          original_data: Json
          reason: string
          requested_by?: string | null
          requested_data: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sale_id: string
          status?: string
          store_id: number
        }
        Update: {
          created_at?: string
          id?: string
          original_data?: Json
          reason?: string
          requested_by?: string | null
          requested_data?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sale_id?: string
          status?: string
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_edit_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          close_cash: number | null
          closed_at: string | null
          id: string
          open_cash: number
          opened_at: string
          opened_by: string | null
          store_id: number
        }
        Insert: {
          close_cash?: number | null
          closed_at?: string | null
          id?: string
          open_cash: number
          opened_at?: string
          opened_by?: string | null
          store_id: number
        }
        Update: {
          close_cash?: number | null
          closed_at?: string | null
          id?: string
          open_cash?: number
          opened_at?: string
          opened_by?: string | null
          store_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_receipt_items: {
        Row: {
          id: string
          product_id: string
          product_name: string
          qty: number
          stock_receipt_id: string
          unit: string
        }
        Insert: {
          id?: string
          product_id: string
          product_name: string
          qty: number
          stock_receipt_id: string
          unit: string
        }
        Update: {
          id?: string
          product_id?: string
          product_name?: string
          qty?: number
          stock_receipt_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_receipt_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_receipt_items_stock_receipt_id_fkey"
            columns: ["stock_receipt_id"]
            isOneToOne: false
            referencedRelation: "stock_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_receipts: {
        Row: {
          created_at: string
          date: string
          id: string
          recorded_by: string | null
          store_id: number
          truck: string | null
          waybill: string | null
        }
        Insert: {
          created_at?: string
          date?: string
          id: string
          recorded_by?: string | null
          store_id: number
          truck?: string | null
          waybill?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          recorded_by?: string | null
          store_id?: number
          truck?: string | null
          waybill?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_receipts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_transfers: {
        Row: {
          created_at: string
          date: string
          from_store: number
          id: string
          note: string | null
          product_id: string
          product_name: string
          qty: number
          to_store: number
          transferred_by: string | null
        }
        Insert: {
          created_at?: string
          date?: string
          from_store: number
          id: string
          note?: string | null
          product_id: string
          product_name: string
          qty: number
          to_store: number
          transferred_by?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          from_store?: number
          id?: string
          note?: string | null
          product_id?: string
          product_name?: string
          qty?: number
          to_store?: number
          transferred_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_transfers_from_store_fkey"
            columns: ["from_store"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transfers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transfers_to_store_fkey"
            columns: ["to_store"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          city: string
          code: string
          id: number
          name: string
        }
        Insert: {
          city: string
          code: string
          id?: number
          name: string
        }
        Update: {
          city?: string
          code?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      transfer_request_items: {
        Row: {
          id: string
          product_id: string
          product_name: string
          qty: number
          request_id: string
          unit: string
        }
        Insert: {
          id?: string
          product_id: string
          product_name: string
          qty: number
          request_id: string
          unit?: string
        }
        Update: {
          id?: string
          product_id?: string
          product_name?: string
          qty?: number
          request_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_request_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_request_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "transfer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_requests: {
        Row: {
          approved_at: string | null
          created_at: string
          id: string
          received_at: string | null
          rejection_reason: string | null
          requested_by: string | null
          requesting_store: number
          source_store: number
          status: string
        }
        Insert: {
          approved_at?: string | null
          created_at?: string
          id: string
          received_at?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          requesting_store: number
          source_store: number
          status?: string
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          id?: string
          received_at?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          requesting_store?: number
          source_store?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_requests_requesting_store_fkey"
            columns: ["requesting_store"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_requests_source_store_fkey"
            columns: ["source_store"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      my_role: { Args: Record<PropertyKey, never>; Returns: string }
      my_store_id: { Args: Record<PropertyKey, never>; Returns: number }
      next_invoice_id: { Args: { p_store_code: string }; Returns: string }
      pieces_per_tonne: { Args: { p_name: string }; Returns: number }
      adjust_stock: {
        Args: { p_store_id: number; p_product_id: string; p_new_qty: number; p_reason: string; p_product_name: string }
        Returns: undefined
      }
      receive_stock: {
        Args: { p_store_id: number; p_date: string; p_waybill: string | null; p_truck: string | null; p_items: Json }
        Returns: string
      }
      receive_transfer: { Args: { p_request_id: string }; Returns: undefined }
      collect_payment: { Args: { p_invoice_id: string; p_amount: number }; Returns: number }
      void_invoice: { Args: { p_invoice_id: string }; Returns: undefined }
      collect_customer_payment: { Args: { p_customer_id: string; p_amount: number }; Returns: number }
      pos_checkout: {
        Args: {
          p_store_id: number
          p_store_code: string
          p_customer_id: string | null
          p_customer_name: string
          p_customer_phone: string | null
          p_items: Json
          p_bill_disc: number
          p_pay_mode: string
          p_paid: number
          p_vat_applied: boolean
        }
        Returns: string
      }
      dashboard_summary: {
        Args: { p_from: string; p_to: string; p_store_id?: number | null }
        Returns: {
          revenue: number
          gross_profit: number
          cogs: number
          invoice_count: number
          outstanding: number
          credit_count: number
          total_expenses: number
        }[]
      }
      revenue_series: {
        Args: { p_days: number; p_store_id?: number | null }
        Returns: { day: string; total: number }[]
      }
      top_products: {
        Args: { p_from: string; p_to: string; p_limit?: number; p_store_id?: number | null }
        Returns: { product_name: string; qty: number; revenue: number }[]
      }
      payment_modes: {
        Args: { p_from: string; p_to: string; p_store_id?: number | null }
        Returns: { pay_mode: string; total: number }[]
      }
      store_ranking: {
        Args: { p_from: string; p_to: string }
        Returns: { store_id: number; total: number; invoice_count: number }[]
      }
      daily_cash_range: {
        Args: { p_from: string; p_to: string; p_store_id?: number | null }
        Returns: {
          store_id: number
          date: string
          opening_cash: number
          sales: number
          expenses: number
          deposits: number
          returns_total: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"]
