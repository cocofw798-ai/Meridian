
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"metadata": NonNullable<Json>,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_settings": {
                  Row: {
                    "created_at": string,"day_end": string,"day_start": string,"days_ahead": number,"enabled": boolean,"note": string | null,"notice_hours": number,"organization_id": string,"slot_minutes": number,"updated_at": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_end"?: string,"day_start"?: string,"days_ahead"?: number,"enabled"?: boolean,"note"?: string | null,"notice_hours"?: number,"organization_id": string,"slot_minutes"?: number,"updated_at"?: string,"weekdays"?: (number)[]
                  }
                  Update: {
                    "created_at"?: string,"day_end"?: string,"day_start"?: string,"days_ahead"?: number,"enabled"?: boolean,"note"?: string | null,"notice_hours"?: number,"organization_id"?: string,"slot_minutes"?: number,"updated_at"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "created_at": string,"email": string | null,"ends_at": string,"id": string,"lead_id": string | null,"message": string | null,"name": string,"organization_id": string,"phone": string | null,"starts_at": string,"status": Database["public"]['Enums']["booking_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"ends_at": string,"id"?: string,"lead_id"?: string | null,"message"?: string | null,"name": string,"organization_id": string,"phone"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"ends_at"?: string,"id"?: string,"lead_id"?: string | null,"message"?: string | null,"name"?: string,"organization_id"?: string,"phone"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_lead_same_org"
      columns: ["lead_id","organization_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "bookings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"business_pages": {
                  Row: {
                    "about": string | null,"created_at": string,"headline": string | null,"in_directory": boolean,"organization_id": string,"published": boolean,"service_area": string | null,"show_contact": boolean,"show_prices": boolean,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"created_at"?: string,"headline"?: string | null,"in_directory"?: boolean,"organization_id": string,"published"?: boolean,"service_area"?: string | null,"show_contact"?: boolean,"show_prices"?: boolean,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "about"?: string | null,"created_at"?: string,"headline"?: string | null,"in_directory"?: boolean,"organization_id"?: string,"published"?: boolean,"service_area"?: string | null,"show_contact"?: boolean,"show_prices"?: boolean,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_pages_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_items": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"organization_id": string,"tax_rate_bp": number,"unit_price_minor": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"organization_id": string,"tax_rate_bp"?: number,"unit_price_minor": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"tax_rate_bp"?: number,"unit_price_minor"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"community_blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"community_credentials": {
                  Row: {
                    "created_at": string,"end_year": number | null,"id": string,"kind": string,"place": string,"start_year": number | null,"status": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_year"?: number | null,"id"?: string,"kind": string,"place": string,"start_year"?: number | null,"status": string,"title": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"end_year"?: number | null,"id"?: string,"kind"?: string,"place"?: string,"start_year"?: number | null,"status"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_credentials_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "community_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"community_messages": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"sender_id": string,"thread_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"sender_id": string,"thread_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string,"thread_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_messages_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "community_threads"
      referencedColumns: ["id"]
    }
                  ]
                },"community_posts": {
                  Row: {
                    "author_id": string,"body": string,"business_name": string | null,"created_at": string,"id": string,"organization_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"business_name"?: string | null,"created_at"?: string,"id"?: string,"organization_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"business_name"?: string | null,"created_at"?: string,"id"?: string,"organization_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "community_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "community_posts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"community_profiles": {
                  Row: {
                    "about": string | null,"accepts_messages": boolean,"created_at": string,"headline": string,"location": string | null,"name": string,"open_to_work": boolean,"updated_at": string,"user_id": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"accepts_messages"?: boolean,"created_at"?: string,"headline": string,"location"?: string | null,"name": string,"open_to_work"?: boolean,"updated_at"?: string,"user_id": string,"website"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"accepts_messages"?: boolean,"created_at"?: string,"headline"?: string,"location"?: string | null,"name"?: string,"open_to_work"?: boolean,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"community_reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"post_id": string | null,"reason": string,"reported_user_id": string | null,"reporter_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"post_id"?: string | null,"reason": string,"reported_user_id"?: string | null,"reporter_id": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"post_id"?: string | null,"reason"?: string,"reported_user_id"?: string | null,"reporter_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_reports_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "community_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"community_threads": {
                  Row: {
                    "created_at": string,"high_read_at": string | null,"id": string,"last_message_at": string,"last_sender_id": string | null,"low_read_at": string | null,"started_by": string,"user_high": string,"user_low": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"high_read_at"?: string | null,"id"?: string,"last_message_at"?: string,"last_sender_id"?: string | null,"low_read_at"?: string | null,"started_by": string,"user_high": string,"user_low": string
                  }
                  Update: {
                    "created_at"?: string,"high_read_at"?: string | null,"id"?: string,"last_message_at"?: string,"last_sender_id"?: string | null,"low_read_at"?: string | null,"started_by"?: string,"user_high"?: string,"user_low"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_threads_started_by_fkey"
      columns: ["started_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_threads_user_high_fkey"
      columns: ["user_high"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_threads_user_low_fkey"
      columns: ["user_low"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"id": string,"name": string,"organization_id": string,"phone": string | null,"portal_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"name": string,"organization_id": string,"phone"?: string | null,"portal_key"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"phone"?: string | null,"portal_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"document_photos": {
                  Row: {
                    "caption": string | null,"created_at": string,"created_by": string | null,"id": string,"image": string,"invoice_id": string | null,"job_id": string | null,"organization_id": string,"position": number,"quote_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image": string,"invoice_id"?: string | null,"job_id"?: string | null,"organization_id": string,"position"?: number,"quote_id"?: string | null
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image"?: string,"invoice_id"?: string | null,"job_id"?: string | null,"organization_id"?: string,"position"?: number,"quote_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_photos_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "document_photos_job_same_org"
      columns: ["job_id","organization_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "document_photos_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_photos_quote_same_org"
      columns: ["quote_id","organization_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"expense_receipts": {
                  Row: {
                    "created_at": string,"expense_id": string,"image": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expense_id": string,"image": string,"organization_id": string
                  }
                  Update: {
                    "created_at"?: string,"expense_id"?: string,"image"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_receipts_expense_same_org"
      columns: ["expense_id","organization_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_minor": number,"category": string,"created_at": string,"created_by": string | null,"currency_code": string,"description": string | null,"has_receipt": boolean,"id": string,"organization_id": string,"spent_on": string,"supplier": string,"tax_minor": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"category"?: string,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"description"?: string | null,"has_receipt"?: boolean,"id"?: string,"organization_id": string,"spent_on": string,"supplier": string,"tax_minor"?: number,"updated_at"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"category"?: string,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"description"?: string | null,"has_receipt"?: boolean,"id"?: string,"organization_id"?: string,"spent_on"?: string,"supplier"?: string,"tax_minor"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "created_at": string,"done": boolean,"id": string,"message": string,"organization_id": string | null,"page": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"message": string,"organization_id"?: string | null,"page"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"message"?: string,"organization_id"?: string | null,"page"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"inquiry_forms": {
                  Row: {
                    "created_at": string,"enabled": boolean,"organization_id": string,"public_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enabled"?: boolean,"organization_id": string,"public_key": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"enabled"?: boolean,"organization_id"?: string,"public_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inquiry_forms_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_items": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"invoice_id": string,"organization_id": string,"position": number,"quantity": number,"subtotal_minor": number | null,"tax_minor": number | null,"tax_rate_bp": number,"unit_price_minor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"invoice_id": string,"organization_id": string,"position"?: number,"quantity"?: number,"subtotal_minor"?: never,"tax_minor"?: never,"tax_rate_bp"?: number,"unit_price_minor": number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"invoice_id"?: string,"organization_id"?: string,"position"?: number,"quantity"?: number,"subtotal_minor"?: never,"tax_minor"?: never,"tax_rate_bp"?: number,"unit_price_minor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_items_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"invoice_payments": {
                  Row: {
                    "amount_minor": number,"created_at": string,"created_by": string | null,"id": string,"invoice_id": string,"method": string | null,"note": string | null,"organization_id": string,"paid_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"invoice_id": string,"method"?: string | null,"note"?: string | null,"organization_id": string,"paid_on": string
                  }
                  Update: {
                    "amount_minor"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"invoice_id"?: string,"method"?: string | null,"note"?: string | null,"organization_id"?: string,"paid_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_payments_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "invoice_payments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_schedules": {
                  Row: {
                    "created_at": string,"created_by": string | null,"every_months": number,"id": string,"invoice_id": string,"last_invoice_id": string | null,"next_date": string,"organization_id": string,"runs": number,"start_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"every_months": number,"id"?: string,"invoice_id": string,"last_invoice_id"?: string | null,"next_date": string,"organization_id": string,"runs"?: number,"start_date": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"every_months"?: number,"id"?: string,"invoice_id"?: string,"last_invoice_id"?: string | null,"next_date"?: string,"organization_id"?: string,"runs"?: number,"start_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_schedules_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "invoice_schedules_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "contact_id": string | null,"created_at": string,"created_by": string | null,"credit_for": string | null,"credited_minor": number,"currency_code": string,"customer_address": string | null,"customer_email": string | null,"customer_name": string,"deposit_percent": number | null,"due_date": string | null,"first_viewed_at": string | null,"id": string,"issue_date": string | null,"last_viewed_at": string | null,"notes": string | null,"number": number | null,"organization_id": string,"paid_at": string | null,"paid_minor": number,"public_key": string,"quote_id": string | null,"reminded_at": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["invoice_status"],"status_changed_at": string,"subtotal_minor": number,"tax_minor": number,"title": string,"total_minor": number,"updated_at": string,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_for"?: string | null,"credited_minor"?: number,"currency_code"?: string,"customer_address"?: string | null,"customer_email"?: string | null,"customer_name": string,"deposit_percent"?: number | null,"due_date"?: string | null,"first_viewed_at"?: string | null,"id"?: string,"issue_date"?: string | null,"last_viewed_at"?: string | null,"notes"?: string | null,"number"?: number | null,"organization_id": string,"paid_at"?: string | null,"paid_minor"?: number,"public_key"?: string,"quote_id"?: string | null,"reminded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"status_changed_at"?: string,"subtotal_minor"?: number,"tax_minor"?: number,"title": string,"total_minor"?: number,"updated_at"?: string,"view_count"?: number
                  }
                  Update: {
                    "contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_for"?: string | null,"credited_minor"?: number,"currency_code"?: string,"customer_address"?: string | null,"customer_email"?: string | null,"customer_name"?: string,"deposit_percent"?: number | null,"due_date"?: string | null,"first_viewed_at"?: string | null,"id"?: string,"issue_date"?: string | null,"last_viewed_at"?: string | null,"notes"?: string | null,"number"?: number | null,"organization_id"?: string,"paid_at"?: string | null,"paid_minor"?: number,"public_key"?: string,"quote_id"?: string | null,"reminded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"status_changed_at"?: string,"subtotal_minor"?: number,"tax_minor"?: number,"title"?: string,"total_minor"?: number,"updated_at"?: string,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_contact_same_org"
      columns: ["contact_id","organization_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "invoices_credit_for_same_org"
      columns: ["credit_for","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "invoices_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_quote_same_org"
      columns: ["quote_id","organization_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"job_checklist_items": {
                  Row: {
                    "body": string,"created_at": string,"done": boolean,"done_at": string | null,"done_by": string | null,"id": string,"job_id": string,"organization_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"done"?: boolean,"done_at"?: string | null,"done_by"?: string | null,"id"?: string,"job_id": string,"organization_id": string,"position"?: number
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"done"?: boolean,"done_at"?: string | null,"done_by"?: string | null,"id"?: string,"job_id"?: string,"organization_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_checklist_items_job_same_org"
      columns: ["job_id","organization_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "address": string | null,"assigned_to": string | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"ends_at": string | null,"id": string,"invoice_id": string | null,"notes": string | null,"organization_id": string,"quote_id": string | null,"starts_at": string | null,"status": Database["public"]['Enums']["job_status"],"status_changed_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"assigned_to"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"id"?: string,"invoice_id"?: string | null,"notes"?: string | null,"organization_id": string,"quote_id"?: string | null,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"status_changed_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"assigned_to"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"id"?: string,"invoice_id"?: string | null,"notes"?: string | null,"organization_id"?: string,"quote_id"?: string | null,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"status_changed_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_contact_same_org"
      columns: ["contact_id","organization_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "jobs_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "jobs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_quote_same_org"
      columns: ["quote_id","organization_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"lead_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"lead_id": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"lead_id": string,"organization_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"lead_id"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_notes_lead_same_org"
      columns: ["lead_id","organization_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "assigned_to": string | null,"company": string | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"email": string | null,"id": string,"message": string | null,"name": string,"organization_id": string,"phone": string | null,"source": Database["public"]['Enums']["lead_source"],"status": Database["public"]['Enums']["lead_status"],"status_changed_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"company"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"message"?: string | null,"name": string,"organization_id": string,"phone"?: string | null,"source": Database["public"]['Enums']["lead_source"],"status"?: Database["public"]['Enums']["lead_status"],"status_changed_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"company"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"message"?: string | null,"name"?: string,"organization_id"?: string,"phone"?: string | null,"source"?: Database["public"]['Enums']["lead_source"],"status"?: Database["public"]['Enums']["lead_status"],"status_changed_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_contact_same_org"
      columns: ["contact_id","organization_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "leads_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_billing": {
                  Row: {
                    "cancel_at_period_end": boolean,"current_period_end": string | null,"organization_id": string,"plan": string,"status": string,"stripe_customer_id": string | null,"stripe_subscription_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"organization_id": string,"plan": string,"status": string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"organization_id"?: string,"plan"?: string,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_billing_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"created_by": string | null,"expires_at": string,"id": string,"invited_email": string,"organization_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["org_role"],"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"invited_email": string,"organization_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["org_role"],"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"invited_email"?: string,"organization_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["org_role"],"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_memberships": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"role": Database["public"]['Enums']["org_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"role": Database["public"]['Enums']["org_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"role"?: Database["public"]['Enums']["org_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "brand_color": string | null,"business_address": string | null,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"currency_code": string,"id": string,"invoice_default_notes": string | null,"logo": string | null,"monthly_goal_minor": number | null,"name": string,"payment_details": string | null,"payment_link": string | null,"payment_terms_days": number,"quote_default_notes": string | null,"quote_valid_days": number | null,"remind_by_email": boolean,"remind_by_sms": boolean,"review_link": string | null,"tax_id": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_color"?: string | null,"business_address"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency_code"?: string,"id"?: string,"invoice_default_notes"?: string | null,"logo"?: string | null,"monthly_goal_minor"?: number | null,"name": string,"payment_details"?: string | null,"payment_link"?: string | null,"payment_terms_days"?: number,"quote_default_notes"?: string | null,"quote_valid_days"?: number | null,"remind_by_email"?: boolean,"remind_by_sms"?: boolean,"review_link"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "brand_color"?: string | null,"business_address"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency_code"?: string,"id"?: string,"invoice_default_notes"?: string | null,"logo"?: string | null,"monthly_goal_minor"?: number | null,"name"?: string,"payment_details"?: string | null,"payment_link"?: string | null,"payment_terms_days"?: number,"quote_default_notes"?: string | null,"quote_valid_days"?: number | null,"remind_by_email"?: boolean,"remind_by_sms"?: boolean,"review_link"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"outbound_messages": {
                  Row: {
                    "automatic": boolean,"channel": string,"created_at": string,"error": string | null,"id": string,"organization_id": string,"recipient": string,"sent_by": string | null,"status": string,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "automatic"?: boolean,"channel": string,"created_at"?: string,"error"?: string | null,"id"?: string,"organization_id": string,"recipient": string,"sent_by"?: string | null,"status"?: string,"target_id": string,"target_type": string
                  }
                  Update: {
                    "automatic"?: boolean,"channel"?: string,"created_at"?: string,"error"?: string | null,"id"?: string,"organization_id"?: string,"recipient"?: string,"sent_by"?: string | null,"status"?: string,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outbound_messages_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quote_items": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"optional": boolean,"organization_id": string,"package": number | null,"position": number,"quantity": number,"quote_id": string,"subtotal_minor": number | null,"tax_minor": number | null,"tax_rate_bp": number,"unit_price_minor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"optional"?: boolean,"organization_id": string,"package"?: number | null,"position"?: number,"quantity"?: number,"quote_id": string,"subtotal_minor"?: never,"tax_minor"?: never,"tax_rate_bp"?: number,"unit_price_minor": number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"optional"?: boolean,"organization_id"?: string,"package"?: number | null,"position"?: number,"quantity"?: number,"quote_id"?: string,"subtotal_minor"?: never,"tax_minor"?: never,"tax_rate_bp"?: number,"unit_price_minor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_items_quote_same_org"
      columns: ["quote_id","organization_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"quote_messages": {
                  Row: {
                    "author": Database["public"]['Enums']["message_author"],"body": string,"created_at": string,"created_by": string | null,"id": string,"organization_id": string,"quote_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: Database["public"]['Enums']["message_author"],"body": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"organization_id": string,"quote_id": string
                  }
                  Update: {
                    "author"?: Database["public"]['Enums']["message_author"],"body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"organization_id"?: string,"quote_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_messages_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_messages_quote_same_org"
      columns: ["quote_id","organization_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"quote_templates": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deposit_percent": number | null,"id": string,"items": NonNullable<Json>,"name": string,"notes": string | null,"organization_id": string,"package_names": (string)[] | null,"recommended_package": number | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deposit_percent"?: number | null,"id"?: string,"items"?: NonNullable<Json>,"name": string,"notes"?: string | null,"organization_id": string,"package_names"?: (string)[] | null,"recommended_package"?: number | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deposit_percent"?: number | null,"id"?: string,"items"?: NonNullable<Json>,"name"?: string,"notes"?: string | null,"organization_id"?: string,"package_names"?: (string)[] | null,"recommended_package"?: number | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_templates_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "accepted_name": string | null,"chosen_extras": (string)[],"chosen_package": number | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"currency_code": string,"customer_email": string | null,"customer_name": string,"decline_reason": string | null,"deposit_percent": number | null,"first_viewed_at": string | null,"id": string,"last_viewed_at": string | null,"lead_id": string | null,"notes": string | null,"number": number,"organization_id": string,"package_names": (string)[] | null,"public_key": string,"recommended_package": number | null,"reminded_at": string | null,"responded_at": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["quote_status"],"status_changed_at": string,"subtotal_minor": number,"tax_minor": number,"title": string,"total_minor": number,"updated_at": string,"valid_until": string | null,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_name"?: string | null,"chosen_extras"?: (string)[],"chosen_package"?: number | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"customer_email"?: string | null,"customer_name": string,"decline_reason"?: string | null,"deposit_percent"?: number | null,"first_viewed_at"?: string | null,"id"?: string,"last_viewed_at"?: string | null,"lead_id"?: string | null,"notes"?: string | null,"number"?: number,"organization_id": string,"package_names"?: (string)[] | null,"public_key"?: string,"recommended_package"?: number | null,"reminded_at"?: string | null,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"status_changed_at"?: string,"subtotal_minor"?: number,"tax_minor"?: number,"title": string,"total_minor"?: number,"updated_at"?: string,"valid_until"?: string | null,"view_count"?: number
                  }
                  Update: {
                    "accepted_name"?: string | null,"chosen_extras"?: (string)[],"chosen_package"?: number | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"customer_email"?: string | null,"customer_name"?: string,"decline_reason"?: string | null,"deposit_percent"?: number | null,"first_viewed_at"?: string | null,"id"?: string,"last_viewed_at"?: string | null,"lead_id"?: string | null,"notes"?: string | null,"number"?: number,"organization_id"?: string,"package_names"?: (string)[] | null,"public_key"?: string,"recommended_package"?: number | null,"reminded_at"?: string | null,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"status_changed_at"?: string,"subtotal_minor"?: number,"tax_minor"?: number,"title"?: string,"total_minor"?: number,"updated_at"?: string,"valid_until"?: string | null,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_contact_same_org"
      columns: ["contact_id","organization_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "quotes_lead_same_org"
      columns: ["lead_id","organization_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "quotes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"time_entries": {
                  Row: {
                    "created_at": string,"ended_at": string | null,"id": string,"invoice_id": string | null,"job_id": string,"note": string | null,"organization_id": string,"started_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_at"?: string | null,"id"?: string,"invoice_id"?: string | null,"job_id": string,"note"?: string | null,"organization_id": string,"started_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"ended_at"?: string | null,"id"?: string,"invoice_id"?: string | null,"job_id"?: string,"note"?: string | null,"organization_id"?: string,"started_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_entries_invoice_same_org"
      columns: ["invoice_id","organization_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "time_entries_job_same_org"
      columns: ["job_id","organization_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"answer_quote":
{ Args: { "p_accept": boolean,"p_extras"?: (string)[],"p_name"?: string,"p_package"?: number,"p_public_key": string,"p_reason"?: string }; Returns: Database["public"]['Enums']["quote_status"]
                           },
"begin_outbound":
{ Args: { "p_channel": string,"p_organization_id": string,"p_target_id": string,"p_target_type": string }; Returns: {
              "message_id": string,"send_to": string
            }[]
                           },
"bill_job_hours":
{ Args: { "p_job_id": string,"p_rate_minor": number,"p_tax_rate_bp"?: number }; Returns: string
                           },
"book_slot":
{ Args: { "p_email": string,"p_message": string,"p_name": string,"p_phone": string,"p_slug": string,"p_starts_at": string }; Returns: undefined
                           },
"business_directory":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: {
              "area": string,"booking": boolean,"headline": string,"logo": string,"name": string,"slug": string
            }[]
                           },
"change_member_role":
{ Args: { "p_membership_id": string,"p_role": Database["public"]['Enums']["org_role"] }; Returns: undefined
                           },
"claim_reminder":
{ Args: { "p_channel": string,"p_organization_id": string,"p_recipient": string,"p_target_id": string,"p_target_type": string }; Returns: string
                           },
"community_inbox":
{ Args: Record<PropertyKey, never>; Returns: {
              "last_from_me": boolean,"last_message": string,"last_message_at": string,"other_headline": string,"other_id": string,"other_name": string,"thread_id": string,"unread": boolean
            }[]
                           },
"community_mark_read":
{ Args: { "p_thread_id": string }; Returns: undefined
                           },
"community_send_message":
{ Args: { "p_body": string,"p_to": string }; Returns: string
                           },
"community_unread_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"configure_inquiry_form":
{ Args: { "p_enabled": boolean,"p_organization_id": string,"p_regenerate"?: boolean }; Returns: string
                           },
"convert_lead_to_contact":
{ Args: { "p_lead_id": string }; Returns: string
                           },
"create_credit_note":
{ Args: { "p_invoice_id": string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_email": string,"p_organization_id": string,"p_role": Database["public"]['Enums']["org_role"] }; Returns: {
              "expires_at": string,"invitation_id": string,"token": string
            }[]
                           },
"create_invoice_from_quote":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"create_organization":
{ Args: { "p_currency_code"?: string,"p_name": string,"p_timezone"?: string }; Returns: string
                           },
"due_reminders":
{ Args: Record<PropertyKey, never>; Returns: {
              "business_phone": string,"channel": string,"currency_code": string,"customer_name": string,"due_date": string,"number": number,"organization_id": string,"organization_name": string,"public_key": string,"recipient": string,"reply_to": string,"starts_at": string,"target_id": string,"target_type": string,"timezone": string,"title": string,"total_minor": number
            }[]
                           },
"finish_outbound":
{ Args: { "p_error"?: string,"p_message_id": string,"p_ok": boolean }; Returns: undefined
                           },
"finish_reminder":
{ Args: { "p_error"?: string,"p_message_id": string,"p_ok": boolean }; Returns: undefined
                           },
"forget_push_subscription":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"founder_feedback":
{ Args: { "p_limit"?: number }; Returns: {
              "business_name": string,"created_at": string,"done": boolean,"id": string,"message": string,"page": string,"sender_email": string,"sender_name": string
            }[]
                           },
"founder_mark_feedback":
{ Args: { "p_done": boolean,"p_id": string }; Returns: undefined
                           },
"founder_moderate":
{ Args: { "p_action": string,"p_post_id": string }; Returns: undefined
                           },
"founder_reports":
{ Args: Record<PropertyKey, never>; Returns: {
              "author_id": string,"author_name": string,"author_suspended": boolean,"body": string,"decision": string,"details": (string)[],"hidden": boolean,"last_report_at": string,"post_id": string,"posted_at": string,"reasons": (string)[],"reports": number
            }[]
                           },
"founder_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_booking_slots":
{ Args: { "p_slug": string }; Returns: Json
                           },
"get_business_page":
{ Args: { "p_slug": string }; Returns: Json
                           },
"get_customer_portal":
{ Args: { "p_key": string }; Returns: Json
                           },
"get_inquiry_form":
{ Args: { "p_public_key": string }; Returns: {
              "organization_name": string
            }[]
                           },
"get_insights":
{ Args: { "p_organization_id": string }; Returns: Json
                           },
"get_invitation":
{ Args: { "p_token": string }; Returns: {
              "email_matches": boolean,"expires_at": string,"organization_name": string,"role": Database["public"]['Enums']["org_role"],"status": string
            }[]
                           },
"get_organization_members":
{ Args: { "p_organization_id": string }; Returns: {
              "display_name": string,"email": string,"joined_at": string,"membership_id": string,"role": Database["public"]['Enums']["org_role"],"user_id": string
            }[]
                           },
"get_organization_plan":
{ Args: { "p_organization_id": string }; Returns: Json
                           },
"get_public_balance":
{ Args: { "p_public_key": string }; Returns: Json
                           },
"get_public_branding":
{ Args: { "p_public_key": string }; Returns: Json
                           },
"get_public_invoice":
{ Args: { "p_public_key": string }; Returns: Json
                           },
"get_public_logo":
{ Args: { "p_public_key": string }; Returns: string
                           },
"get_public_photo":
{ Args: { "p_key": string,"p_photo": string }; Returns: string
                           },
"get_public_photos":
{ Args: { "p_key": string }; Returns: Json
                           },
"get_public_quote":
{ Args: { "p_public_key": string }; Returns: Json
                           },
"get_referral_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"get_referrals":
{ Args: { "p_organization_id": string }; Returns: Json
                           },
"has_sample_data":
{ Args: { "p_organization_id": string }; Returns: boolean
                           },
"invoice_summary":
{ Args: { "p_organization_id": string }; Returns: {
              "currency_code": string,"draft_count": number,"overdue_count": number,"overdue_total_minor": number,"paid_month_count": number,"paid_month_total_minor": number,"unpaid_count": number,"unpaid_total_minor": number
            }[]
                           },
"is_operator":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"load_sample_data":
{ Args: { "p_organization_id": string }; Returns: undefined
                           },
"post_quote_message":
{ Args: { "p_body": string,"p_public_key": string }; Returns: undefined
                           },
"push_keys":
{ Args: { "p_private"?: string,"p_public"?: string }; Returns: {
              "private_key": string,"public_key": string
            }[]
                           },
"push_targets":
{ Args: { "p_kind": string,"p_ref": string }; Returns: {
              "auth": string,"endpoint": string,"organization_id": string,"p256dh": string,"target_id": string
            }[]
                           },
"quote_summary":
{ Args: { "p_organization_id": string }; Returns: {
              "currency_code": string,"draft_count": number,"open_count": number,"open_total_minor": number,"won_month_count": number,"won_month_total_minor": number
            }[]
                           },
"record_document_view":
{ Args: { "p_kind": string,"p_public_key": string }; Returns: undefined
                           },
"remove_member":
{ Args: { "p_membership_id": string }; Returns: undefined
                           },
"remove_sample_data":
{ Args: { "p_organization_id": string }; Returns: undefined
                           },
"reset_customer_portal":
{ Args: { "p_contact_id": string }; Returns: string
                           },
"respond_to_quote":
{ Args: { "p_accept": boolean,"p_public_key": string }; Returns: Database["public"]['Enums']["quote_status"]
                           },
"revoke_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"run_invoice_schedules":
{ Args: { "p_organization_id": string }; Returns: number
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"search_organization":
{ Args: { "p_organization_id": string,"p_query": string }; Returns: {
              "currency_code": string,"id": string,"kind": string,"number": number,"status": string,"subtitle": string,"title": string,"total_minor": number,"updated_at": string
            }[]
                           },
"settle_invoice":
{ Args: { "p_invoice_id": string,"p_method"?: string }; Returns: number
                           },
"submit_inquiry":
{ Args: { "p_company": string,"p_email": string,"p_message": string,"p_name": string,"p_phone": string,"p_public_key": string }; Returns: undefined
                           },
"turn_off_two_step":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"turn_on_two_step":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"two_step_enabled":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "booking_status": "requested"|"confirmed"|"cancelled","invoice_status": "draft"|"sent"|"paid"|"void"|"issued","job_status": "planned"|"busy"|"done"|"invoiced"|"cancelled","lead_source": "form"|"manual"|"booking","lead_status": "new"|"contacted"|"quoted"|"won"|"lost","message_author": "customer"|"business","org_role": "owner"|"admin"|"member"|"viewer","quote_status": "draft"|"sent"|"accepted"|"declined"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "booking_status": ["requested", "confirmed", "cancelled"],"invoice_status": ["draft", "sent", "paid", "void", "issued"],"job_status": ["planned", "busy", "done", "invoiced", "cancelled"],"lead_source": ["form", "manual", "booking"],"lead_status": ["new", "contacted", "quoted", "won", "lost"],"message_author": ["customer", "business"],"org_role": ["owner", "admin", "member", "viewer"],"quote_status": ["draft", "sent", "accepted", "declined"]
          }
        }
} as const
