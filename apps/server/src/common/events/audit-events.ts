export const AuditEvent = {
  // Workspace
  WORKSPACE_CREATED: 'workspace.created',
  WORKSPACE_UPDATED: 'workspace.updated',
  WORKSPACE_INVITE_CREATED: 'workspace.invite_created',
  WORKSPACE_INVITE_RESENT: 'workspace.invite_resent',
  WORKSPACE_INVITE_REVOKED: 'workspace.invite_revoked',

  // User
  USER_CREATED: 'user.created',
  USER_DELETED: 'user.deleted',
  USER_LOGIN: 'user.login',
  USER_LOGIN_FAILED: 'user.login_failed',
  USER_LOGOUT: 'user.logout',
  USER_ROLE_CHANGED: 'user.role_changed',
  USER_PASSWORD_CHANGED: 'user.password_changed',
  USER_PASSWORD_RESET: 'user.password_reset',
  USER_PASSWORD_RESET_REQUESTED: 'user.password_reset_requested',
  USER_UPDATED: 'user.updated',
  USER_DEACTIVATED: 'user.deactivated',
  USER_ACTIVATED: 'user.activated',

  // API Keys
  API_KEY_CREATED: 'api_key.created',
  API_KEY_UPDATED: 'api_key.updated',
  API_KEY_DELETED: 'api_key.deleted',

  // OAuth
  OAUTH_CLIENT_REGISTERED: 'oauth_client.registered',
  OAUTH_GRANT_CREATED: 'oauth_grant.created',
  OAUTH_GRANT_REVOKED: 'oauth_grant.revoked',

  // Integrations
  INTEGRATION_INSTALLED: 'integration.installed',
  INTEGRATION_UNINSTALLED: 'integration.uninstalled',
  INTEGRATION_CONNECTED: 'integration.connected',
  INTEGRATION_DISCONNECTED: 'integration.disconnected',

  // SCIM Tokens
  SCIM_TOKEN_CREATED: 'scim_token.created',
  SCIM_TOKEN_UPDATED: 'scim_token.updated',
  SCIM_TOKEN_DELETED: 'scim_token.deleted',

  // Space
  SPACE_CREATED: 'space.created',
  SPACE_UPDATED: 'space.updated',
  SPACE_TRASHED: 'space.trashed',
  SPACE_RESTORED: 'space.restored',
  SPACE_DELETED: 'space.deleted',
  SPACE_ARCHIVED: 'space.archived',
  SPACE_UNARCHIVED: 'space.unarchived',
  SPACE_MEMBER_ADDED: 'space.member_added',
  SPACE_MEMBER_REMOVED: 'space.member_removed',
  SPACE_MEMBER_ROLE_CHANGED: 'space.member_role_changed',
  SPACE_ACCESS_REQUESTED: 'space.access_requested',
  SPACE_ACCESS_APPROVED: 'space.access_approved',
  SPACE_ACCESS_REJECTED: 'space.access_rejected',
  SPACE_ACCESS_CANCELLED: 'space.access_cancelled',

  // Group
  GROUP_CREATED: 'group.created',
  GROUP_UPDATED: 'group.updated',
  GROUP_DELETED: 'group.deleted',
  GROUP_MEMBER_ADDED: 'group.member_added',
  GROUP_MEMBER_REMOVED: 'group.member_removed',

  // Comment
  COMMENT_CREATED: 'comment.created',
  COMMENT_DELETED: 'comment.deleted',

  // Comment updates / resolve
  COMMENT_UPDATED: 'comment.updated',
  COMMENT_RESOLVED: 'comment.resolved',
  COMMENT_REOPENED: 'comment.reopened',

  // Page
  PAGE_CREATED: 'page.created',
  PAGE_UPDATED: 'page.updated',
  PAGE_TRASHED: 'page.trashed',
  PAGE_DELETED: 'page.deleted',
  PAGE_RESTORED: 'page.restored',
  PAGE_MOVED_TO_SPACE: 'page.moved_to_space',
  PAGE_DUPLICATED: 'page.duplicated',
  PAGE_VERSION_RESTORED: 'page.version_restored',
  PAGE_LOCKED: 'page.locked',
  PAGE_UNLOCKED: 'page.unlocked',
  // Page permission
  PAGE_RESTRICTED: 'page.restricted',
  PAGE_RESTRICTION_REMOVED: 'page.restriction_removed',
  PAGE_PERMISSION_ADDED: 'page.permission_added',
  PAGE_PERMISSION_REMOVED: 'page.permission_removed',
  PAGE_PERMISSION_ROLE_CHANGED: 'page.permission_role_changed',
  // Page verification
  PAGE_VERIFICATION_CREATED: 'page.verification_created',
  PAGE_VERIFICATION_UPDATED: 'page.verification_updated',
  PAGE_VERIFICATION_REMOVED: 'page.verification_removed',
  PAGE_VERIFIER_ADDED: 'page.verifier_added',
  PAGE_VERIFIER_REMOVED: 'page.verifier_removed',
  PAGE_VERIFIED: 'page.verified',
  PAGE_APPROVAL_REQUESTED: 'page.approval_requested',
  PAGE_APPROVAL_REJECTED: 'page.approval_rejected',
  PAGE_CLARIFICATION_REQUESTED: 'page.clarification_requested',
  PAGE_MARKED_OBSOLETE: 'page.marked_obsolete',
  PAGE_VERIFICATION_INVALIDATED: 'page.verification_invalidated',

  // Share
  SHARE_CREATED: 'share.created',
  SHARE_DELETED: 'share.deleted',

  // Import / Export
  PAGE_IMPORTED: 'page.imported',
  PAGE_EXPORTED: 'page.exported',
  SPACE_EXPORTED: 'space.exported',

  // SSO provider management
  SSO_PROVIDER_CREATED: 'sso.provider_created',
  SSO_PROVIDER_UPDATED: 'sso.provider_updated',
  SSO_PROVIDER_DELETED: 'sso.provider_deleted',

  // MFA
  USER_MFA_ENABLED: 'user.mfa_enabled',
  USER_MFA_DISABLED: 'user.mfa_disabled',
  USER_MFA_BACKUP_CODE_GENERATED: 'user.mfa_backup_code_generated',

  // License
  LICENSE_ACTIVATED: 'license.activated',
  LICENSE_REMOVED: 'license.removed',

  // Attachment
  ATTACHMENT_UPLOADED: 'attachment.uploaded',
  ATTACHMENT_DELETED: 'attachment.deleted',

  // SIEM streaming
  SIEM_DESTINATION_CREATED: 'siem_destination.created',
  SIEM_DESTINATION_UPDATED: 'siem_destination.updated',
  SIEM_DESTINATION_DELETED: 'siem_destination.deleted',
  SIEM_DESTINATION_TEST: 'siem_destination.test',

  // Template
  TEMPLATE_CREATED: 'template.created',
  TEMPLATE_UPDATED: 'template.updated',
  TEMPLATE_DELETED: 'template.deleted',

  // Document metadata
  DOC_METADATA_UPDATED: 'doc_metadata.updated',

  // Sessions
  SESSION_CONFLICT: 'session.conflict',
  SESSION_CONFLICT_RESOLVED: 'session.conflict_resolved',
  SESSION_REVOKED: 'session.revoked',
  SESSIONS_REVOKED: 'session.all_revoked',

  // Audit trail management
  AUDIT_RETENTION_UPDATED: 'audit.retention_updated',
  AUDIT_EXPORTED: 'audit.exported',
  AUDIT_PURGED: 'audit.purged',

  // Generic fallback for every state-changing API call that does not emit a
  // dedicated domain event. Guarantees that no user action goes unrecorded.
  API_REQUEST: 'api.request',
  // Announcement
  ANNOUNCEMENT_CREATED: 'announcement.created',
  ANNOUNCEMENT_UPDATED: 'announcement.updated',
  ANNOUNCEMENT_ARCHIVED: 'announcement.archived',
  ANNOUNCEMENT_UNARCHIVED: 'announcement.unarchived',
  ANNOUNCEMENT_DELETED: 'announcement.deleted',

  // Base
  BASE_PROPERTY_UPDATED: 'base.property.updated',
  BASE_FORM_SHARE_UPDATED: 'base.form_share.updated',
} as const;

export type AuditEventType = (typeof AuditEvent)[keyof typeof AuditEvent];

// Every action is audited. Keep the set for backwards compatibility, but do
// not silence any event: the audit trail must be complete.
export const EXCLUDED_AUDIT_EVENTS: Set<string> = new Set<string>();

export const AuditResource = {
  WORKSPACE: 'workspace',
  USER: 'user',
  PAGE: 'page',
  SPACE: 'space',
  SPACE_MEMBER: 'space_member',
  GROUP: 'group',
  COMMENT: 'comment',
  SHARE: 'share',
  API_KEY: 'api_key',
  OAUTH_CLIENT: 'oauth_client',
  OAUTH_GRANT: 'oauth_grant',
  INTEGRATION: 'integration',
  SCIM_TOKEN: 'scim_token',
  SSO_PROVIDER: 'sso_provider',
  WORKSPACE_INVITATION: 'workspace_invitation',
  ATTACHMENT: 'attachment',
  LICENSE: 'license',
  SIEM_DESTINATION: 'siem_destination',
  TEMPLATE: 'template',
  LABEL: 'label',
  BASE: 'base',
  SESSION: 'session',
  DOC_METADATA: 'doc_metadata',
  PERSONAL_SPACE: 'personal_space',
  AUDIT_LOG: 'audit_log',
  API_REQUEST: 'api_request',
  ANNOUNCEMENT: 'announcement',
} as const;

export type AuditResourceType =
  (typeof AuditResource)[keyof typeof AuditResource];

export type ActorType = 'user' | 'system' | 'api_key' | 'oauth';

export interface AuditLogPayload {
  event: AuditEventType;
  resourceType: AuditResourceType;
  resourceId?: string;
  spaceId?: string;
  changes?: {
    before?: Record<string, any>;
    after?: Record<string, any>;
  };
  metadata?: Record<string, any>;
}

export interface AuditLogData extends AuditLogPayload {
  workspaceId: string;
  actorId?: string;
  actorType: ActorType;
  ipAddress?: string;
  userAgent?: string;
}
