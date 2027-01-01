
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activities": {
                  Row: {
                    "budget": string | null,"created_at": string,"created_by": string | null,"details": string | null,"follow_up_at": string | null,"happened_at": string,"id": string,"interest": string | null,"is_feedback": boolean,"lead_id": string,"next_step": string | null,"objections": (string)[],"outcome": string | null,"requested_features": (string)[],"summary": string | null,"timeline": string | null,"type": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: string | null,"follow_up_at"?: string | null,"happened_at"?: string,"id"?: string,"interest"?: string | null,"is_feedback"?: boolean,"lead_id": string,"next_step"?: string | null,"objections"?: (string)[],"outcome"?: string | null,"requested_features"?: (string)[],"summary"?: string | null,"timeline"?: string | null,"type": string,"workspace_id": string
                  }
                  Update: {
                    "budget"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: string | null,"follow_up_at"?: string | null,"happened_at"?: string,"id"?: string,"interest"?: string | null,"is_feedback"?: boolean,"lead_id"?: string,"next_step"?: string | null,"objections"?: (string)[],"outcome"?: string | null,"requested_features"?: (string)[],"summary"?: string | null,"timeline"?: string | null,"type"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "activities_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "activities_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"changes": NonNullable<Json>,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"user_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"changes"?: NonNullable<Json>,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"user_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "action"?: string,"changes"?: NonNullable<Json>,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"user_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_contacts": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"full_name": string,"id": string,"is_decision_maker": boolean,"is_primary": boolean,"lead_id": string,"phone": string | null,"position": string | null,"preferred_method": string | null,"updated_at": string,"updated_by": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name": string,"id"?: string,"is_decision_maker"?: boolean,"is_primary"?: boolean,"lead_id": string,"phone"?: string | null,"position"?: string | null,"preferred_method"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"is_decision_maker"?: boolean,"is_primary"?: boolean,"lead_id"?: string,"phone"?: string | null,"position"?: string | null,"preferred_method"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_contacts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_contacts_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "lead_contacts_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "lead_contacts_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "lead_contacts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_stage_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"id": string,"lead_id": string,"lost_reason": string | null,"new_status": string,"previous_status": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"lead_id": string,"lost_reason"?: string | null,"new_status": string,"previous_status"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"lead_id"?: string,"lost_reason"?: string | null,"new_status"?: string,"previous_status"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_stage_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_stage_history_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "lead_stage_history_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "lead_stage_history_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "address": string | null,"assigned_to": string | null,"city": string | null,"company_name": string,"contacted_at": string | null,"county": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"digital_need": string | null,"discovered_at": string,"domain_norm": string | null,"email": string | null,"email_norm": string | null,"estimated_value": number | null,"external_id": string | null,"facebook": string | null,"finder": Json | null,"google_maps_url": string | null,"id": string,"industry": string | null,"instagram": string | null,"last_activity_at": string | null,"legal_name": string | null,"linkedin": string | null,"lost_at": string | null,"lost_reason": string | null,"lost_reason_details": string | null,"name_norm": string | null,"next_follow_up_at": string | null,"next_step": string | null,"notes": string | null,"opportunity_score": number,"phone": string | null,"phone_norm": string | null,"priority": string,"replied_at": string | null,"score_auto": number,"score_explanation": NonNullable<Json>,"score_manual": number | null,"score_manual_at": string | null,"score_manual_by": string | null,"search_text": string | null,"social_active": boolean,"source": string,"source_url": string | null,"status": string,"updated_at": string,"updated_by": string | null,"verified_at": string | null,"version": number,"website": string | null,"website_issues": (string)[],"website_issues_other": string | null,"website_status": string,"won_at": string | null,"won_value": number | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"assigned_to"?: string | null,"city"?: string | null,"company_name": string,"contacted_at"?: string | null,"county"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"digital_need"?: string | null,"discovered_at"?: string,"domain_norm"?: never,"email"?: string | null,"email_norm"?: never,"estimated_value"?: number | null,"external_id"?: string | null,"facebook"?: string | null,"finder"?: Json | null,"google_maps_url"?: string | null,"id"?: string,"industry"?: string | null,"instagram"?: string | null,"last_activity_at"?: string | null,"legal_name"?: string | null,"linkedin"?: string | null,"lost_at"?: string | null,"lost_reason"?: string | null,"lost_reason_details"?: string | null,"name_norm"?: never,"next_follow_up_at"?: string | null,"next_step"?: string | null,"notes"?: string | null,"opportunity_score"?: number,"phone"?: string | null,"phone_norm"?: never,"priority"?: string,"replied_at"?: string | null,"score_auto"?: number,"score_explanation"?: NonNullable<Json>,"score_manual"?: number | null,"score_manual_at"?: string | null,"score_manual_by"?: string | null,"search_text"?: never,"social_active"?: boolean,"source"?: string,"source_url"?: string | null,"status"?: string,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"version"?: number,"website"?: string | null,"website_issues"?: (string)[],"website_issues_other"?: string | null,"website_status"?: string,"won_at"?: string | null,"won_value"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "address"?: string | null,"assigned_to"?: string | null,"city"?: string | null,"company_name"?: string,"contacted_at"?: string | null,"county"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"digital_need"?: string | null,"discovered_at"?: string,"domain_norm"?: never,"email"?: string | null,"email_norm"?: never,"estimated_value"?: number | null,"external_id"?: string | null,"facebook"?: string | null,"finder"?: Json | null,"google_maps_url"?: string | null,"id"?: string,"industry"?: string | null,"instagram"?: string | null,"last_activity_at"?: string | null,"legal_name"?: string | null,"linkedin"?: string | null,"lost_at"?: string | null,"lost_reason"?: string | null,"lost_reason_details"?: string | null,"name_norm"?: never,"next_follow_up_at"?: string | null,"next_step"?: string | null,"notes"?: string | null,"opportunity_score"?: number,"phone"?: string | null,"phone_norm"?: never,"priority"?: string,"replied_at"?: string | null,"score_auto"?: number,"score_explanation"?: NonNullable<Json>,"score_manual"?: number | null,"score_manual_at"?: string | null,"score_manual_by"?: string | null,"search_text"?: never,"social_active"?: boolean,"source"?: string,"source_url"?: string | null,"status"?: string,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"version"?: number,"website"?: string | null,"website_issues"?: (string)[],"website_issues_other"?: string | null,"website_status"?: string,"won_at"?: string | null,"won_value"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_score_manual_by_fkey"
      columns: ["score_manual_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"dedupe_key": string | null,"id": string,"lead_id": string | null,"message": string,"read_at": string | null,"task_id": string | null,"type": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"lead_id"?: string | null,"message": string,"read_at"?: string | null,"task_id"?: string | null,"type": string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"lead_id"?: string | null,"message"?: string,"read_at"?: string | null,"task_id"?: string | null,"type"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"place_index": {
                  Row: {
                    "bbox": (number)[] | null,"created_at": string,"file": string,"meta": Json | null,"part": number,"release": string,"size": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bbox"?: (number)[] | null,"created_at"?: string,"file": string,"meta"?: Json | null,"part": number,"release": string,"size": number
                  }
                  Update: {
                    "bbox"?: (number)[] | null,"created_at"?: string,"file"?: string,"meta"?: Json | null,"part"?: number,"release"?: string,"size"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"preferences": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email": string,"full_name": string,"id": string,"preferences"?: NonNullable<Json>
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"preferences"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"prospect_decisions": {
                  Row: {
                    "decided_at": string,"decided_by": string | null,"decision": string,"external_id": string,"provider": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string,"decided_by"?: string | null,"decision"?: string,"external_id": string,"provider": string,"workspace_id": string
                  }
                  Update: {
                    "decided_at"?: string,"decided_by"?: string | null,"decision"?: string,"external_id"?: string,"provider"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prospect_decisions_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prospect_decisions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"prospects": {
                  Row: {
                    "address": string | null,"audit": NonNullable<Json>,"category": string | null,"checked_at": string | null,"city": string | null,"confidence": number,"county": string,"created_at": string,"domain_norm": string | null,"email": string | null,"external_id": string,"facebook": string | null,"fit": number,"id": string,"industry": string,"instagram": string | null,"lat": number | null,"lead_id": string | null,"lng": number | null,"name": string,"need": number,"phone": string,"phone_norm": string | null,"pitch": string | null,"platform_url": string | null,"reasons": NonNullable<Json>,"research": string | null,"score": number | null,"search_text": string | null,"status": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"audit"?: NonNullable<Json>,"category"?: string | null,"checked_at"?: string | null,"city"?: string | null,"confidence"?: number,"county": string,"created_at"?: string,"domain_norm"?: never,"email"?: string | null,"external_id": string,"facebook"?: string | null,"fit"?: number,"id"?: string,"industry": string,"instagram"?: string | null,"lat"?: number | null,"lead_id"?: string | null,"lng"?: number | null,"name": string,"need"?: number,"phone": string,"phone_norm"?: never,"pitch"?: string | null,"platform_url"?: string | null,"reasons"?: NonNullable<Json>,"research"?: string | null,"score"?: never,"search_text"?: never,"status"?: string,"website"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "address"?: string | null,"audit"?: NonNullable<Json>,"category"?: string | null,"checked_at"?: string | null,"city"?: string | null,"confidence"?: number,"county"?: string,"created_at"?: string,"domain_norm"?: never,"email"?: string | null,"external_id"?: string,"facebook"?: string | null,"fit"?: number,"id"?: string,"industry"?: string,"instagram"?: string | null,"lat"?: number | null,"lead_id"?: string | null,"lng"?: number | null,"name"?: string,"need"?: number,"phone"?: string,"phone_norm"?: never,"pitch"?: string | null,"platform_url"?: string | null,"reasons"?: NonNullable<Json>,"research"?: string | null,"score"?: never,"search_text"?: never,"status"?: string,"website"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prospects_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prospects_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prospects_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prospects_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assigned_to": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_at": string | null,"id": string,"kind": string,"lead_id": string | null,"priority": string,"status": string,"title": string,"updated_at": string,"updated_by": string | null,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_at"?: string | null,"id"?: string,"kind"?: string,"lead_id"?: string | null,"priority"?: string,"status"?: string,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"workspace_id": string
                  }
                  Update: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_at"?: string | null,"id"?: string,"kind"?: string,"lead_id"?: string | null,"priority"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "call_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_lead_id_workspace_id_fkey"
      columns: ["lead_id","workspace_id"]
isOneToOne: false
      referencedRelation: "leads_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"revoked_at": string | null,"role": string,"token_hash": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"token_hash": string,"workspace_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workspace_invitations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "active": boolean,"joined_at": string,"role": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"joined_at"?: string,"role"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"joined_at"?: string,"role"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"priority_industries": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"priority_industries"?: (string)[]
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"priority_industries"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "call_list": {
                  Row: {
                    "assigned_to": string | null,"call_state": string | null,"calls": number,"city": string | null,"company_name": string,"county": string | null,"created_at": string,"digital_need": string | null,"estimated_value": number | null,"facebook": string | null,"finder": Json | null,"id": string,"industry": string | null,"last_call_at": string | null,"last_details": string | null,"last_outcome": string | null,"next_follow_up_at": string | null,"next_step": string | null,"opportunity_score": number,"phone": string | null,"score_manual": number | null,"search_text": string | null,"status": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "leads_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"leads_list": {
                  Row: {
                    "address": string | null,"assigned_to": string | null,"city": string | null,"company_name": string,"contact_name": string | null,"contacted_at": string | null,"county": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"digital_need": string | null,"discovered_at": string,"domain_norm": string | null,"email": string | null,"email_norm": string | null,"estimated_value": number | null,"external_id": string | null,"facebook": string | null,"follow_up_overdue": boolean | null,"google_maps_url": string | null,"has_website": boolean | null,"id": string,"industry": string | null,"instagram": string | null,"last_activity_at": string | null,"legal_name": string | null,"linkedin": string | null,"lost_at": string | null,"lost_reason": string | null,"lost_reason_details": string | null,"name_norm": string | null,"next_follow_up_at": string | null,"next_step": string | null,"notes": string | null,"opportunity_score": number,"phone": string | null,"phone_norm": string | null,"priority": string,"replied_at": string | null,"score_auto": number,"score_explanation": NonNullable<Json>,"score_manual": number | null,"score_manual_at": string | null,"score_manual_by": string | null,"search_text": string | null,"social_active": boolean,"source": string,"source_url": string | null,"status": string,"updated_at": string,"updated_by": string | null,"verified_at": string | null,"version": number,"website": string | null,"website_issues": (string)[],"website_issues_other": string | null,"website_status": string,"won_at": string | null,"won_value": number | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "leads_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_score_manual_by_fkey"
      columns: ["score_manual_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"timeline": {
                  Row: {
                    "actor_id": string | null,"at": string | null,"company_name": string | null,"details": string | null,"id": string | null,"is_feedback": boolean | null,"kind": string | null,"lead_id": string | null,"outcome": string | null,"previous_status": string | null,"subtype": string | null,"summary": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "call_counts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"check_import_rows":
{ Args: { "p_rows": Json }; Returns: {
              "domain_key": string,"email_key": string,"idx": number,"match_id": string,"match_name": string,"match_reasons": (string)[],"name_key": string,"phone_key": string
            }[]
                           },
"dashboard_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"find_duplicate_leads":
{ Args: { "p_email"?: string,"p_exclude"?: string,"p_name": string,"p_phone"?: string,"p_website"?: string }; Returns: {
              "city": string,"company_name": string,"id": string,"reasons": (string)[],"status": string
            }[]
                           },
"finder_stats":
{ Args: { "p_county"?: string }; Returns: Json
                           },
"lead_facets":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"niche_stats":
{ Args: { "p_county": string }; Returns: {
              "city": string,"industry": string,"total": number,"with_site": number
            }[]
                           },
"pipeline_cards":
{ Args: { "p_assigned"?: string,"p_limit"?: number }; Returns: {
              "assigned_to": string,"city": string,"company_name": string,"estimated_value": number,"id": string,"next_follow_up_at": string,"opportunity_score": number,"priority": string,"score_manual": number,"stage_count": number,"stage_value": number,"status": string,"won_value": number
            }[]
                           },
"purge_lead":
{ Args: { "p_lead": string }; Returns: undefined
                           },
"report_breakdown":
{ Args: { "p_dimension": string,"p_from": string,"p_to": string,"p_user"?: string }; Returns: {
              "contacted": number,"key": string,"leads": number,"lost": number,"replied": number,"won": number,"won_value": number
            }[]
                           },
"report_users":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "calls": number,"contacted": number,"leads_found": number,"lost": number,"meetings": number,"positive": number,"proposals": number,"user_id": string,"won": number,"won_value": number
            }[]
                           },
"set_lead_status":
{ Args: { "p_expected": string,"p_lead": string,"p_lost_details"?: string,"p_lost_reason"?: string,"p_status": string,"p_won_value"?: number }; Returns: string
                           },
"sync_due_notifications":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"tidy_prospects":
{ Args: { "p_county": string }; Returns: undefined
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
            
          }
        }
} as const
