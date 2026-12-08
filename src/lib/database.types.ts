/**
 * TypeScript types for the database, in the format produced by
 * `supabase gen types typescript`. Written by hand to match
 * supabase/migrations; regenerate with the Supabase CLI once it is available
 * and keep the two in sync.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type OrgRole = "owner" | "admin" | "member" | "viewer";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { display_name?: string | null };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          currency_code: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { name?: string; currency_code?: string; timezone?: string };
        Relationships: [];
      };
      organization_memberships: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string;
          role: OrgRole;
          created_at: string;
          updated_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_invitations: {
        Row: {
          id: string;
          organization_id: string;
          invited_email: string;
          role: OrgRole;
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          revoked_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      contacts: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id: string;
          name: string;
          email?: string | null;
          phone?: string | null;
        };
        Update: { name?: string; email?: string | null; phone?: string | null };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_organization: {
        Args: { p_name: string; p_currency_code?: string; p_timezone?: string };
        Returns: string;
      };
      get_organization_members: {
        Args: { p_organization_id: string };
        Returns: {
          membership_id: string;
          user_id: string;
          role: OrgRole;
          display_name: string | null;
          email: string;
          joined_at: string;
        }[];
      };
      change_member_role: {
        Args: { p_membership_id: string; p_role: OrgRole };
        Returns: undefined;
      };
      remove_member: {
        Args: { p_membership_id: string };
        Returns: undefined;
      };
      create_invitation: {
        Args: { p_organization_id: string; p_email: string; p_role: OrgRole };
        Returns: { invitation_id: string; token: string; expires_at: string }[];
      };
      revoke_invitation: {
        Args: { p_invitation_id: string };
        Returns: undefined;
      };
      get_invitation: {
        Args: { p_token: string };
        Returns: {
          organization_name: string;
          role: OrgRole;
          expires_at: string;
          status: "pending" | "accepted" | "revoked" | "expired";
          email_matches: boolean;
        }[];
      };
      accept_invitation: {
        Args: { p_token: string };
        Returns: string;
      };
    };
    Enums: { org_role: OrgRole };
    CompositeTypes: { [_ in never]: never };
  };
};
