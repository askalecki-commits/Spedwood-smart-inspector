
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_requests": {
                  Row: {
                    "created_at": string,"entity_id": string | null,"id": string,"input_tokens": number | null,"kind": string,"model": string,"ok": boolean,"org_id": string,"output_tokens": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entity_id"?: string | null,"id"?: string,"input_tokens"?: number | null,"kind": string,"model": string,"ok"?: boolean,"org_id": string,"output_tokens"?: number | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"entity_id"?: string | null,"id"?: string,"input_tokens"?: number | null,"kind"?: string,"model"?: string,"ok"?: boolean,"org_id"?: string,"output_tokens"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_requests_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "active": boolean,"asset_type": string,"created_at": string,"department_id": string | null,"id": string,"inventory_no": string,"is_demo": boolean,"location_id": string | null,"manufacturer": string | null,"model": string | null,"name": string,"notes": string | null,"org_id": string,"photo_paths": (string)[],"production_year": number | null,"serial_no": string | null,"status": Database["public"]['Enums']["asset_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"asset_type"?: string,"created_at"?: string,"department_id"?: string | null,"id"?: string,"inventory_no": string,"is_demo"?: boolean,"location_id"?: string | null,"manufacturer"?: string | null,"model"?: string | null,"name": string,"notes"?: string | null,"org_id": string,"photo_paths"?: (string)[],"production_year"?: number | null,"serial_no"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"asset_type"?: string,"created_at"?: string,"department_id"?: string | null,"id"?: string,"inventory_no"?: string,"is_demo"?: boolean,"location_id"?: string | null,"manufacturer"?: string | null,"model"?: string | null,"name"?: string,"notes"?: string | null,"org_id"?: string,"photo_paths"?: (string)[],"production_year"?: number | null,"serial_no"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"new_data": Json | null,"old_data": Json | null,"org_id": string | null,"record_id": string | null,"table_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"org_id"?: string | null,"record_id"?: string | null,"table_name"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"org_id"?: string | null,"record_id"?: string | null,"table_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"checklist_items": {
                  Row: {
                    "condition": Json | null,"created_at": string,"help_text": string | null,"id": string,"in_random_pool": boolean,"item_type": Database["public"]['Enums']["checklist_item_type"],"max_value": number | null,"min_value": number | null,"options": NonNullable<Json>,"org_id": string,"photo_on_fail": boolean,"position": number,"question": string,"required": boolean,"template_id": string,"unit": string | null,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "condition"?: Json | null,"created_at"?: string,"help_text"?: string | null,"id"?: string,"in_random_pool"?: boolean,"item_type": Database["public"]['Enums']["checklist_item_type"],"max_value"?: number | null,"min_value"?: number | null,"options"?: NonNullable<Json>,"org_id": string,"photo_on_fail"?: boolean,"position"?: number,"question": string,"required"?: boolean,"template_id": string,"unit"?: string | null,"weight"?: number
                  }
                  Update: {
                    "condition"?: Json | null,"created_at"?: string,"help_text"?: string | null,"id"?: string,"in_random_pool"?: boolean,"item_type"?: Database["public"]['Enums']["checklist_item_type"],"max_value"?: number | null,"min_value"?: number | null,"options"?: NonNullable<Json>,"org_id"?: string,"photo_on_fail"?: boolean,"position"?: number,"question"?: string,"required"?: boolean,"template_id"?: string,"unit"?: string | null,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_items_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_items_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "checklist_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"checklist_templates": {
                  Row: {
                    "active": boolean,"ai_generated": boolean,"code_prefix": string | null,"created_at": string,"created_by": string | null,"default_instruction_id": string | null,"default_point_seconds": number | null,"description": string | null,"id": string,"is_demo": boolean,"name": string,"org_id": string,"random_pool_draw": number,"standards": (string)[],"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"ai_generated"?: boolean,"code_prefix"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_instruction_id"?: string | null,"default_point_seconds"?: number | null,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"org_id": string,"random_pool_draw"?: number,"standards"?: (string)[],"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "active"?: boolean,"ai_generated"?: boolean,"code_prefix"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_instruction_id"?: string | null,"default_point_seconds"?: number | null,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"org_id"?: string,"random_pool_draw"?: number,"standards"?: (string)[],"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_templates_default_instruction_id_fkey"
      columns: ["default_instruction_id"]
isOneToOne: false
      referencedRelation: "instructions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_templates_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"control_points": {
                  Row: {
                    "active": boolean,"asset_id": string | null,"checklist_template_id": string | null,"code": string,"created_at": string,"created_by": string | null,"department_id": string | null,"description": string | null,"expected_duration_seconds": number,"frequency_note": string | null,"id": string,"inspection_scope": (string)[],"instruction_id": string | null,"is_demo": boolean,"location_id": string | null,"map_id": string | null,"map_x": number | null,"map_y": number | null,"name": string,"org_id": string,"place_photo_path": string | null,"reference_photo_path": string | null,"require_comment_on_nok": boolean,"require_photo": boolean,"require_photo_on_nok": boolean,"responsible_user_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"asset_id"?: string | null,"checklist_template_id"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"description"?: string | null,"expected_duration_seconds"?: number,"frequency_note"?: string | null,"id"?: string,"inspection_scope"?: (string)[],"instruction_id"?: string | null,"is_demo"?: boolean,"location_id"?: string | null,"map_id"?: string | null,"map_x"?: number | null,"map_y"?: number | null,"name": string,"org_id": string,"place_photo_path"?: string | null,"reference_photo_path"?: string | null,"require_comment_on_nok"?: boolean,"require_photo"?: boolean,"require_photo_on_nok"?: boolean,"responsible_user_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"asset_id"?: string | null,"checklist_template_id"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"description"?: string | null,"expected_duration_seconds"?: number,"frequency_note"?: string | null,"id"?: string,"inspection_scope"?: (string)[],"instruction_id"?: string | null,"is_demo"?: boolean,"location_id"?: string | null,"map_id"?: string | null,"map_x"?: number | null,"map_y"?: number | null,"name"?: string,"org_id"?: string,"place_photo_path"?: string | null,"reference_photo_path"?: string | null,"require_comment_on_nok"?: boolean,"require_photo"?: boolean,"require_photo_on_nok"?: boolean,"responsible_user_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "control_points_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_checklist_template_id_fkey"
      columns: ["checklist_template_id"]
isOneToOne: false
      referencedRelation: "checklist_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_instruction_id_fkey"
      columns: ["instruction_id"]
isOneToOne: false
      referencedRelation: "instructions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_points_responsible_user_id_fkey"
      columns: ["responsible_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"description": string | null,"id": string,"is_demo": boolean,"name": string,"org_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"org_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"org_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"devices": {
                  Row: {
                    "app_version": string | null,"created_at": string,"device_id": string,"id": string,"last_seen_at": string,"last_sync_at": string | null,"org_id": string,"pending_items": number,"platform": string,"push_token": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"created_at"?: string,"device_id": string,"id"?: string,"last_seen_at"?: string,"last_sync_at"?: string | null,"org_id": string,"pending_items"?: number,"platform": string,"push_token"?: string | null,"user_id": string
                  }
                  Update: {
                    "app_version"?: string | null,"created_at"?: string,"device_id"?: string,"id"?: string,"last_seen_at"?: string,"last_sync_at"?: string | null,"org_id"?: string,"pending_items"?: number,"platform"?: string,"push_token"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "devices_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"instruction_acknowledgements": {
                  Row: {
                    "acknowledged_at": string,"device_id": string | null,"id": string,"instruction_id": string,"org_id": string,"revision_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string,"device_id"?: string | null,"id"?: string,"instruction_id": string,"org_id": string,"revision_id": string,"user_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string,"device_id"?: string | null,"id"?: string,"instruction_id"?: string,"org_id"?: string,"revision_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "instruction_acknowledgements_instruction_id_fkey"
      columns: ["instruction_id"]
isOneToOne: false
      referencedRelation: "instructions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_acknowledgements_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_acknowledgements_revision_id_fkey"
      columns: ["revision_id"]
isOneToOne: false
      referencedRelation: "instruction_revisions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_acknowledgements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"instruction_revisions": {
                  Row: {
                    "ai_generated": boolean,"ai_provider": string | null,"approved_at": string | null,"approved_by": string | null,"change_note": string | null,"content": NonNullable<Json>,"created_at": string,"created_by": string | null,"id": string,"instruction_id": string,"org_id": string,"rejected_reason": string | null,"revision_no": number,"status": Database["public"]['Enums']["revision_status"],"submitted_at": string | null,"submitted_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generated"?: boolean,"ai_provider"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"change_note"?: string | null,"content"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"instruction_id": string,"org_id": string,"rejected_reason"?: string | null,"revision_no": number,"status"?: Database["public"]['Enums']["revision_status"],"submitted_at"?: string | null,"submitted_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "ai_generated"?: boolean,"ai_provider"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"change_note"?: string | null,"content"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"instruction_id"?: string,"org_id"?: string,"rejected_reason"?: string | null,"revision_no"?: number,"status"?: Database["public"]['Enums']["revision_status"],"submitted_at"?: string | null,"submitted_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "instruction_revisions_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_revisions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_revisions_instruction_id_fkey"
      columns: ["instruction_id"]
isOneToOne: false
      referencedRelation: "instructions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_revisions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instruction_revisions_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"instructions": {
                  Row: {
                    "asset_id": string | null,"category": Database["public"]['Enums']["instruction_category"],"created_at": string,"created_by": string | null,"department_id": string | null,"doc_number": string,"id": string,"is_demo": boolean,"language": Database["public"]['Enums']["app_language"],"location_id": string | null,"org_id": string,"published_revision_id": string | null,"responsible_user_id": string | null,"status": Database["public"]['Enums']["instruction_status"],"title": string,"updated_at": string,"workstation": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"category": Database["public"]['Enums']["instruction_category"],"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"doc_number": string,"id"?: string,"is_demo"?: boolean,"language"?: Database["public"]['Enums']["app_language"],"location_id"?: string | null,"org_id": string,"published_revision_id"?: string | null,"responsible_user_id"?: string | null,"status"?: Database["public"]['Enums']["instruction_status"],"title": string,"updated_at"?: string,"workstation"?: string | null
                  }
                  Update: {
                    "asset_id"?: string | null,"category"?: Database["public"]['Enums']["instruction_category"],"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"doc_number"?: string,"id"?: string,"is_demo"?: boolean,"language"?: Database["public"]['Enums']["app_language"],"location_id"?: string | null,"org_id"?: string,"published_revision_id"?: string | null,"responsible_user_id"?: string | null,"status"?: Database["public"]['Enums']["instruction_status"],"title"?: string,"updated_at"?: string,"workstation"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "instructions_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_published_revision_fk"
      columns: ["published_revision_id"]
isOneToOne: false
      referencedRelation: "instruction_revisions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "instructions_responsible_user_id_fkey"
      columns: ["responsible_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"code_hash": string,"created_at": string,"created_by": string | null,"department_id": string | null,"email": string | null,"expires_at": string,"full_name": string | null,"id": string,"org_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["app_role"],"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"code_hash": string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"email"?: string | null,"expires_at"?: string,"full_name"?: string | null,"id"?: string,"org_id": string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"code_hash"?: string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"email"?: string | null,"expires_at"?: string,"full_name"?: string | null,"id"?: string,"org_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"issues": {
                  Row: {
                    "asset_id": string | null,"assignee_id": string | null,"control_point_id": string | null,"corrective_action": string | null,"cost": number | null,"created_at": string,"currency": string,"description": string | null,"due_at": string | null,"escalated_at": string | null,"escalation_level": number,"five_why": Json | null,"id": string,"is_demo": boolean,"is_repeat": boolean,"location_id": string | null,"number": string,"org_id": string,"photos_after": (string)[],"photos_before": (string)[],"preventive_action": string | null,"priority": Database["public"]['Enums']["issue_priority"],"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"result_id": string | null,"root_cause": string | null,"source": string,"status": Database["public"]['Enums']["issue_status"],"title": string,"updated_at": string,"verification_note": string | null,"verified_at": string | null,"verified_by": string | null,"walk_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"assignee_id"?: string | null,"control_point_id"?: string | null,"corrective_action"?: string | null,"cost"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"due_at"?: string | null,"escalated_at"?: string | null,"escalation_level"?: number,"five_why"?: Json | null,"id"?: string,"is_demo"?: boolean,"is_repeat"?: boolean,"location_id"?: string | null,"number": string,"org_id": string,"photos_after"?: (string)[],"photos_before"?: (string)[],"preventive_action"?: string | null,"priority"?: Database["public"]['Enums']["issue_priority"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"result_id"?: string | null,"root_cause"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["issue_status"],"title": string,"updated_at"?: string,"verification_note"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"walk_id"?: string | null
                  }
                  Update: {
                    "asset_id"?: string | null,"assignee_id"?: string | null,"control_point_id"?: string | null,"corrective_action"?: string | null,"cost"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"due_at"?: string | null,"escalated_at"?: string | null,"escalation_level"?: number,"five_why"?: Json | null,"id"?: string,"is_demo"?: boolean,"is_repeat"?: boolean,"location_id"?: string | null,"number"?: string,"org_id"?: string,"photos_after"?: (string)[],"photos_before"?: (string)[],"preventive_action"?: string | null,"priority"?: Database["public"]['Enums']["issue_priority"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"result_id"?: string | null,"root_cause"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["issue_status"],"title"?: string,"updated_at"?: string,"verification_note"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"walk_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "issues_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_control_point_id_fkey"
      columns: ["control_point_id"]
isOneToOne: false
      referencedRelation: "control_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_result_id_fkey"
      columns: ["result_id"]
isOneToOne: false
      referencedRelation: "walk_point_results"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "issues_walk_id_fkey"
      columns: ["walk_id"]
isOneToOne: false
      referencedRelation: "walks"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"department_id": string | null,"description": string | null,"id": string,"is_demo": boolean,"kind": Database["public"]['Enums']["location_kind"],"name": string,"org_id": string,"parent_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"department_id"?: string | null,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"kind"?: Database["public"]['Enums']["location_kind"],"name": string,"org_id": string,"parent_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"department_id"?: string | null,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"kind"?: Database["public"]['Enums']["location_kind"],"name"?: string,"org_id"?: string,"parent_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "active": boolean,"created_at": string,"deactivated_at": string | null,"deactivated_by": string | null,"department_id": string | null,"employee_no": string | null,"id": string,"job_title": string | null,"org_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"department_id"?: string | null,"employee_no"?: string | null,"id"?: string,"job_title"?: string | null,"org_id": string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"department_id"?: string | null,"employee_no"?: string | null,"id"?: string,"job_title"?: string | null,"org_id"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_deactivated_by_fkey"
      columns: ["deactivated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"data": NonNullable<Json>,"entity_id": string | null,"entity_type": string | null,"id": string,"org_id": string,"push_attempts": number,"push_error": string | null,"push_status": string,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"org_id": string,"push_attempts"?: number,"push_error"?: string | null,"push_status"?: string,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"org_id"?: string,"push_attempts"?: number,"push_error"?: string | null,"push_status"?: string,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"org_counters": {
                  Row: {
                    "counter": string,"org_id": string,"value": number,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "counter": string,"org_id": string,"value"?: number,"year": number
                  }
                  Update: {
                    "counter"?: string,"org_id"?: string,"value"?: number,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_counters_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"org_settings": {
                  Row: {
                    "issue_escalation_hours": number,"location_check_enabled": boolean,"min_point_seconds": number,"min_seconds_between_points": number,"min_walk_duration_ratio": number,"org_id": string,"retention_months_audit": number | null,"retention_months_media": number | null,"upcoming_walk_notice_minutes": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "issue_escalation_hours"?: number,"location_check_enabled"?: boolean,"min_point_seconds"?: number,"min_seconds_between_points"?: number,"min_walk_duration_ratio"?: number,"org_id": string,"retention_months_audit"?: number | null,"retention_months_media"?: number | null,"upcoming_walk_notice_minutes"?: number,"updated_at"?: string
                  }
                  Update: {
                    "issue_escalation_hours"?: number,"location_check_enabled"?: boolean,"min_point_seconds"?: number,"min_seconds_between_points"?: number,"min_walk_duration_ratio"?: number,"org_id"?: string,"retention_months_audit"?: number | null,"retention_months_media"?: number | null,"upcoming_walk_notice_minutes"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_settings_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"default_language": Database["public"]['Enums']["app_language"],"id": string,"is_demo": boolean,"logo_path": string | null,"name": string,"slug": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_language"?: Database["public"]['Enums']["app_language"],"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"name": string,"slug": string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"default_language"?: Database["public"]['Enums']["app_language"],"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"name"?: string,"slug"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string,"id": string,"is_platform_admin": boolean,"language": Database["public"]['Enums']["app_language"],"theme": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id": string,"is_platform_admin"?: boolean,"language"?: Database["public"]['Enums']["app_language"],"theme"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"is_platform_admin"?: boolean,"language"?: Database["public"]['Enums']["app_language"],"theme"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qr_codes": {
                  Row: {
                    "created_at": string,"created_by": string | null,"entity_id": string,"entity_type": Database["public"]['Enums']["qr_entity_type"],"id": string,"label": string | null,"last_printed_at": string | null,"org_id": string,"print_count": number,"replaced_by": string | null,"revoke_reason": string | null,"revoked_at": string | null,"revoked_by": string | null,"status": Database["public"]['Enums']["qr_status"],"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"entity_id": string,"entity_type": Database["public"]['Enums']["qr_entity_type"],"id"?: string,"label"?: string | null,"last_printed_at"?: string | null,"org_id": string,"print_count"?: number,"replaced_by"?: string | null,"revoke_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"status"?: Database["public"]['Enums']["qr_status"],"token"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"entity_id"?: string,"entity_type"?: Database["public"]['Enums']["qr_entity_type"],"id"?: string,"label"?: string | null,"last_printed_at"?: string | null,"org_id"?: string,"print_count"?: number,"replaced_by"?: string | null,"revoke_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"status"?: Database["public"]['Enums']["qr_status"],"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_replaced_by_fkey"
      columns: ["replaced_by"]
isOneToOne: false
      referencedRelation: "qr_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "permission": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "permission": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "permission"?: string,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    
                  ]
                },"shifts": {
                  Row: {
                    "active": boolean,"created_at": string,"days_of_week": (number)[],"end_time": string,"id": string,"is_production": boolean,"name": string,"org_id": string,"start_time": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"days_of_week"?: (number)[],"end_time": string,"id"?: string,"is_production"?: boolean,"name": string,"org_id": string,"start_time": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"days_of_week"?: (number)[],"end_time"?: string,"id"?: string,"is_production"?: boolean,"name"?: string,"org_id"?: string,"start_time"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"team_members": {
                  Row: {
                    "org_id": string,"team_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "org_id": string,"team_id": string,"user_id": string
                  }
                  Update: {
                    "org_id"?: string,"team_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "created_at": string,"department_id": string | null,"id": string,"name": string,"org_id": string,"shift_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"id"?: string,"name": string,"org_id": string,"shift_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"id"?: string,"name"?: string,"org_id"?: string,"shift_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_point_results": {
                  Row: {
                    "answers": NonNullable<Json>,"checklist_snapshot": NonNullable<Json>,"client_uuid": string,"comment": string | null,"control_point_id": string,"device_id": string | null,"finished_at": string | null,"geo": Json | null,"id": string,"na_reason": string | null,"org_id": string,"performed_by": string,"photo_paths": (string)[],"qr_code_id": string | null,"qr_token": string | null,"received_at": string,"scan_method": Database["public"]['Enums']["scan_method"] | null,"scanned_at": string | null,"score": number | null,"skip_reason": string | null,"started_at": string | null,"status": Database["public"]['Enums']["point_result_status"],"walk_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: NonNullable<Json>,"checklist_snapshot"?: NonNullable<Json>,"client_uuid": string,"comment"?: string | null,"control_point_id": string,"device_id"?: string | null,"finished_at"?: string | null,"geo"?: Json | null,"id"?: string,"na_reason"?: string | null,"org_id": string,"performed_by": string,"photo_paths"?: (string)[],"qr_code_id"?: string | null,"qr_token"?: string | null,"received_at"?: string,"scan_method"?: Database["public"]['Enums']["scan_method"] | null,"scanned_at"?: string | null,"score"?: number | null,"skip_reason"?: string | null,"started_at"?: string | null,"status": Database["public"]['Enums']["point_result_status"],"walk_id": string
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"checklist_snapshot"?: NonNullable<Json>,"client_uuid"?: string,"comment"?: string | null,"control_point_id"?: string,"device_id"?: string | null,"finished_at"?: string | null,"geo"?: Json | null,"id"?: string,"na_reason"?: string | null,"org_id"?: string,"performed_by"?: string,"photo_paths"?: (string)[],"qr_code_id"?: string | null,"qr_token"?: string | null,"received_at"?: string,"scan_method"?: Database["public"]['Enums']["scan_method"] | null,"scanned_at"?: string | null,"score"?: number | null,"skip_reason"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["point_result_status"],"walk_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_point_results_control_point_id_fkey"
      columns: ["control_point_id"]
isOneToOne: false
      referencedRelation: "control_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_point_results_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_point_results_performed_by_fkey"
      columns: ["performed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_point_results_qr_code_id_fkey"
      columns: ["qr_code_id"]
isOneToOne: false
      referencedRelation: "qr_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_point_results_walk_id_fkey"
      columns: ["walk_id"]
isOneToOne: false
      referencedRelation: "walks"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_schedules": {
                  Row: {
                    "active": boolean,"assignee_department_id": string | null,"assignee_role": Database["public"]['Enums']["app_role"] | null,"assignee_shift_id": string | null,"assignee_team_id": string | null,"assignee_user_id": string | null,"created_at": string,"created_by": string | null,"day_of_month": number | null,"days_of_week": (number)[],"due_window_minutes": number,"escalate_to_user_id": string | null,"grace_minutes": number,"id": string,"interval_hours": number | null,"is_demo": boolean,"name": string,"offset_minutes": number,"org_id": string,"recurrence": Database["public"]['Enums']["recurrence_kind"],"shift_id": string | null,"time_of_day": string | null,"timezone": string,"updated_at": string,"valid_from": string,"valid_to": string | null,"walk_template_id": string,"window_end": string | null,"window_start": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"assignee_department_id"?: string | null,"assignee_role"?: Database["public"]['Enums']["app_role"] | null,"assignee_shift_id"?: string | null,"assignee_team_id"?: string | null,"assignee_user_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"day_of_month"?: number | null,"days_of_week"?: (number)[],"due_window_minutes"?: number,"escalate_to_user_id"?: string | null,"grace_minutes"?: number,"id"?: string,"interval_hours"?: number | null,"is_demo"?: boolean,"name": string,"offset_minutes"?: number,"org_id": string,"recurrence": Database["public"]['Enums']["recurrence_kind"],"shift_id"?: string | null,"time_of_day"?: string | null,"timezone"?: string,"updated_at"?: string,"valid_from"?: string,"valid_to"?: string | null,"walk_template_id": string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"assignee_department_id"?: string | null,"assignee_role"?: Database["public"]['Enums']["app_role"] | null,"assignee_shift_id"?: string | null,"assignee_team_id"?: string | null,"assignee_user_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"day_of_month"?: number | null,"days_of_week"?: (number)[],"due_window_minutes"?: number,"escalate_to_user_id"?: string | null,"grace_minutes"?: number,"id"?: string,"interval_hours"?: number | null,"is_demo"?: boolean,"name"?: string,"offset_minutes"?: number,"org_id"?: string,"recurrence"?: Database["public"]['Enums']["recurrence_kind"],"shift_id"?: string | null,"time_of_day"?: string | null,"timezone"?: string,"updated_at"?: string,"valid_from"?: string,"valid_to"?: string | null,"walk_template_id"?: string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_schedules_assignee_department_id_fkey"
      columns: ["assignee_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_assignee_shift_id_fkey"
      columns: ["assignee_shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_assignee_team_id_fkey"
      columns: ["assignee_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_assignee_user_id_fkey"
      columns: ["assignee_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_escalate_to_user_id_fkey"
      columns: ["escalate_to_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_schedules_walk_template_id_fkey"
      columns: ["walk_template_id"]
isOneToOne: false
      referencedRelation: "walk_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_template_points": {
                  Row: {
                    "control_point_id": string,"id": string,"org_id": string,"position": number,"required": boolean,"template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "control_point_id": string,"id"?: string,"org_id": string,"position"?: number,"required"?: boolean,"template_id": string
                  }
                  Update: {
                    "control_point_id"?: string,"id"?: string,"org_id"?: string,"position"?: number,"required"?: boolean,"template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_template_points_control_point_id_fkey"
      columns: ["control_point_id"]
isOneToOne: false
      referencedRelation: "control_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_template_points_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_template_points_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "walk_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_templates": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"description": string | null,"enforce_order": boolean,"id": string,"is_demo": boolean,"min_duration_seconds": number | null,"name": string,"org_id": string,"updated_at": string,"walk_type_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"enforce_order"?: boolean,"id"?: string,"is_demo"?: boolean,"min_duration_seconds"?: number | null,"name": string,"org_id": string,"updated_at"?: string,"walk_type_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"enforce_order"?: boolean,"id"?: string,"is_demo"?: boolean,"min_duration_seconds"?: number | null,"name"?: string,"org_id"?: string,"updated_at"?: string,"walk_type_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_templates_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_templates_walk_type_id_fkey"
      columns: ["walk_type_id"]
isOneToOne: false
      referencedRelation: "walk_types"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_types": {
                  Row: {
                    "active": boolean,"code": string,"color": string,"created_at": string,"description": string | null,"id": string,"is_demo": boolean,"name": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"color"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"org_id": string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"color"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_types_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"walks": {
                  Row: {
                    "assigned_department_id": string | null,"assigned_role": Database["public"]['Enums']["app_role"] | null,"assigned_shift_id": string | null,"assigned_team_id": string | null,"assigned_user_id": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"critical_count": number,"current_point_id": string | null,"device_id": string | null,"due_end": string,"due_start": string,"escalate_to_user_id": string | null,"flags": NonNullable<Json>,"grace_minutes": number,"id": string,"is_adhoc": boolean,"last_scan_at": string | null,"last_synced_at": string | null,"nok_count": number,"note": string | null,"notified_overdue_at": string | null,"notified_upcoming_at": string | null,"org_id": string,"performed_by": string | null,"points_done": number,"points_total": number,"random_items": NonNullable<Json>,"schedule_id": string | null,"score": number | null,"started_at": string | null,"status": Database["public"]['Enums']["walk_status"],"title": string,"updated_at": string,"walk_template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_department_id"?: string | null,"assigned_role"?: Database["public"]['Enums']["app_role"] | null,"assigned_shift_id"?: string | null,"assigned_team_id"?: string | null,"assigned_user_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"critical_count"?: number,"current_point_id"?: string | null,"device_id"?: string | null,"due_end": string,"due_start": string,"escalate_to_user_id"?: string | null,"flags"?: NonNullable<Json>,"grace_minutes"?: number,"id"?: string,"is_adhoc"?: boolean,"last_scan_at"?: string | null,"last_synced_at"?: string | null,"nok_count"?: number,"note"?: string | null,"notified_overdue_at"?: string | null,"notified_upcoming_at"?: string | null,"org_id": string,"performed_by"?: string | null,"points_done"?: number,"points_total"?: number,"random_items"?: NonNullable<Json>,"schedule_id"?: string | null,"score"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["walk_status"],"title": string,"updated_at"?: string,"walk_template_id": string
                  }
                  Update: {
                    "assigned_department_id"?: string | null,"assigned_role"?: Database["public"]['Enums']["app_role"] | null,"assigned_shift_id"?: string | null,"assigned_team_id"?: string | null,"assigned_user_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"critical_count"?: number,"current_point_id"?: string | null,"device_id"?: string | null,"due_end"?: string,"due_start"?: string,"escalate_to_user_id"?: string | null,"flags"?: NonNullable<Json>,"grace_minutes"?: number,"id"?: string,"is_adhoc"?: boolean,"last_scan_at"?: string | null,"last_synced_at"?: string | null,"nok_count"?: number,"note"?: string | null,"notified_overdue_at"?: string | null,"notified_upcoming_at"?: string | null,"org_id"?: string,"performed_by"?: string | null,"points_done"?: number,"points_total"?: number,"random_items"?: NonNullable<Json>,"schedule_id"?: string | null,"score"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["walk_status"],"title"?: string,"updated_at"?: string,"walk_template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walks_assigned_department_id_fkey"
      columns: ["assigned_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_assigned_shift_id_fkey"
      columns: ["assigned_shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_assigned_team_id_fkey"
      columns: ["assigned_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_assigned_user_id_fkey"
      columns: ["assigned_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_current_point_id_fkey"
      columns: ["current_point_id"]
isOneToOne: false
      referencedRelation: "control_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_escalate_to_user_id_fkey"
      columns: ["escalate_to_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_performed_by_fkey"
      columns: ["performed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "walk_schedules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_walk_template_id_fkey"
      columns: ["walk_template_id"]
isOneToOne: false
      referencedRelation: "walk_templates"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_secret": string }; Returns: string
                           },
"approve_instruction_revision":
{ Args: { "p_note"?: string,"p_revision_id": string }; Returns: undefined
                           },
"create_adhoc_walk":
{ Args: { "p_assignee": string,"p_due_end": string,"p_due_start": string,"p_note"?: string,"p_template_id": string }; Returns: string
                           },
"create_instruction_revision":
{ Args: { "p_change_note"?: string,"p_instruction_id": string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_department"?: string,"p_email": string,"p_full_name": string,"p_org": string,"p_role": Database["public"]['Enums']["app_role"],"p_valid_days"?: number }; Returns: Json
                           },
"create_organization":
{ Args: { "p_install_pack"?: boolean,"p_name": string }; Returns: string
                           },
"dashboard_summary":
{ Args: { "p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"device_heartbeat":
{ Args: { "p_app_version": string,"p_device_id": string,"p_org": string,"p_pending"?: number,"p_platform": string,"p_push_token"?: string }; Returns: undefined
                           },
"ensure_qr_code":
{ Args: { "p_entity_id": string,"p_entity_type": Database["public"]['Enums']["qr_entity_type"] }; Returns: {
              "created_at": string,
"created_by": string | null,
"entity_id": string,
"entity_type": Database["public"]['Enums']["qr_entity_type"],
"id": string,
"label": string | null,
"last_printed_at": string | null,
"org_id": string,
"print_count": number,
"replaced_by": string | null,
"revoke_reason": string | null,
"revoked_at": string | null,
"revoked_by": string | null,
"status": Database["public"]['Enums']["qr_status"],
"token": string
            }
                          SetofOptions: {
        from: "*"
        to: "qr_codes"
        isOneToOne: true
        isSetofReturn: false
      } },
"generate_walks_now":
{ Args: { "p_hours"?: number,"p_org": string }; Returns: number
                           },
"install_forklift_pack":
{ Args: { "p_org": string }; Returns: Json
                           },
"install_hse_fire_pack":
{ Args: { "p_org": string }; Returns: Json
                           },
"mark_qr_printed":
{ Args: { "p_ids": (string)[] }; Returns: number
                           },
"my_walk_bundle":
{ Args: { "p_hours_ahead"?: number,"p_org": string }; Returns: Json
                           },
"quick_add_control_points":
{ Args: { "p_location"?: string,"p_names": (string)[],"p_org": string,"p_template": string,"p_walk_template"?: string }; Returns: (string)[]
                           },
"reject_instruction_revision":
{ Args: { "p_reason": string,"p_revision_id": string }; Returns: undefined
                           },
"replace_qr_code":
{ Args: { "p_qr_id": string,"p_reason"?: string }; Returns: {
              "created_at": string,
"created_by": string | null,
"entity_id": string,
"entity_type": Database["public"]['Enums']["qr_entity_type"],
"id": string,
"label": string | null,
"last_printed_at": string | null,
"org_id": string,
"print_count": number,
"replaced_by": string | null,
"revoke_reason": string | null,
"revoked_at": string | null,
"revoked_by": string | null,
"status": Database["public"]['Enums']["qr_status"],
"token": string
            }
                          SetofOptions: {
        from: "*"
        to: "qr_codes"
        isOneToOne: true
        isSetofReturn: false
      } },
"report_summary":
{ Args: { "p_department"?: string,"p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"resolve_qr":
{ Args: { "p_token": string }; Returns: {
              "entity_id": string,"entity_type": Database["public"]['Enums']["qr_entity_type"],"org_id": string,"qr_id": string,"replaced_by_token": string,"status": Database["public"]['Enums']["qr_status"],"title": string
            }[]
                           },
"submit_instruction_revision":
{ Args: { "p_revision_id": string }; Returns: undefined
                           },
"sync_walk":
{ Args: { "p": Json }; Returns: Json
                           }
          }
          Enums: {
            "app_language": "pl"|"en"|"uk"|"de","app_role": "super_admin"|"company_admin"|"operations_director"|"production_manager"|"maintenance_manager"|"hse_specialist"|"quality_specialist"|"auditor"|"shift_leader"|"worker"|"read_only","asset_status": "in_service"|"maintenance"|"out_of_service"|"decommissioned","checklist_item_type": "yes_no"|"ok_nok"|"single_choice"|"multi_choice"|"text"|"number"|"temperature"|"pressure"|"dimension"|"rating"|"photo"|"signature"|"qr_scan","instruction_category": "workstation"|"hse"|"machine_operation"|"production"|"quality"|"smed"|"tpm"|"five_s"|"warehouse"|"packing_loading"|"emergency"|"custom","instruction_status": "draft"|"in_review"|"approved"|"archived","issue_priority": "low"|"medium"|"high"|"critical","issue_status": "open"|"in_progress"|"resolved"|"verified"|"closed"|"rejected","location_kind": "site"|"building"|"hall"|"zone"|"area"|"warehouse"|"outdoor"|"office"|"other","point_result_status": "ok"|"nok"|"na"|"needs_repair"|"critical"|"skipped","qr_entity_type": "control_point"|"asset"|"location"|"instruction","qr_status": "active"|"revoked","recurrence_kind": "hourly"|"daily"|"per_shift"|"weekly"|"monthly"|"weekdays"|"before_production"|"after_production"|"ad_hoc","revision_status": "draft"|"in_review"|"approved"|"rejected"|"superseded","scan_method": "camera"|"nfc","walk_status": "planned"|"in_progress"|"completed"|"incomplete"|"missed"|"cancelled"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_language": ["pl", "en", "uk", "de"],"app_role": ["super_admin", "company_admin", "operations_director", "production_manager", "maintenance_manager", "hse_specialist", "quality_specialist", "auditor", "shift_leader", "worker", "read_only"],"asset_status": ["in_service", "maintenance", "out_of_service", "decommissioned"],"checklist_item_type": ["yes_no", "ok_nok", "single_choice", "multi_choice", "text", "number", "temperature", "pressure", "dimension", "rating", "photo", "signature", "qr_scan"],"instruction_category": ["workstation", "hse", "machine_operation", "production", "quality", "smed", "tpm", "five_s", "warehouse", "packing_loading", "emergency", "custom"],"instruction_status": ["draft", "in_review", "approved", "archived"],"issue_priority": ["low", "medium", "high", "critical"],"issue_status": ["open", "in_progress", "resolved", "verified", "closed", "rejected"],"location_kind": ["site", "building", "hall", "zone", "area", "warehouse", "outdoor", "office", "other"],"point_result_status": ["ok", "nok", "na", "needs_repair", "critical", "skipped"],"qr_entity_type": ["control_point", "asset", "location", "instruction"],"qr_status": ["active", "revoked"],"recurrence_kind": ["hourly", "daily", "per_shift", "weekly", "monthly", "weekdays", "before_production", "after_production", "ad_hoc"],"revision_status": ["draft", "in_review", "approved", "rejected", "superseded"],"scan_method": ["camera", "nfc"],"walk_status": ["planned", "in_progress", "completed", "incomplete", "missed", "cancelled"]
          }
        }
} as const
