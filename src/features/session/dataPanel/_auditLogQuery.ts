// The user's audit log from Hanko: each sign-in, sign-out, failed attempt and change to their account.

// ── Local Framework
import { constructSampleAuditLogs } from './_auditLogSamples';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One event as Hanko's Admin API returns it, from 'GET /audit_logs'.
export interface AuditLog {
    actor_email?: string;
    actor_user_id?: string;
    created_at: string;
    details?: Record<string, unknown> | null; // Extra facts that only some types of event have.
    error?: string; // Why an attempt failed.
    id: string;
    meta_http_request_id: string;
    meta_source_ip: string;
    meta_user_agent: string;
    type: AuditLogTypeId;
    updated_at: string;
}

// Every type Hanko records.
export type AuditLogTypeId =
    | 'email_created'
    | 'email_deleted'
    | 'email_verified'
    | 'login_failure'
    | 'login_success'
    | 'otp_created'
    | 'passcode_login_final_failed'
    | 'passcode_login_final_succeeded'
    | 'passcode_login_init_failed'
    | 'passcode_login_init_succeeded'
    | 'passkey_created'
    | 'passkey_deleted'
    | 'password_changed'
    | 'password_deleted'
    | 'password_login_failed'
    | 'password_login_succeeded'
    | 'password_set_failed'
    | 'password_set_succeeded'
    | 'primary_email_changed'
    | 'security_key_created'
    | 'security_notification_sent'
    | 'thirdparty_linking_succeeded'
    | 'thirdparty_signin_signup_failed'
    | 'thirdparty_signin_succeeded'
    | 'thirdparty_signup_succeeded'
    | 'token_exchange_failed'
    | 'token_exchange_succeeded'
    | 'user_created'
    | 'user_deleted'
    | 'user_logged_out'
    | 'username_changed'
    | 'username_deleted'
    | 'webauthn_authentication_final_failed'
    | 'webauthn_authentication_final_succeeded'
    | 'webauthn_authentication_init_failed'
    | 'webauthn_authentication_init_succeeded'
    | 'webauthn_credential_deleted'
    | 'webauthn_credential_updated'
    | 'webauthn_registration_final_failed'
    | 'webauthn_registration_final_succeeded'
    | 'webauthn_registration_init_failed'
    | 'webauthn_registration_init_succeeded';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The events recorded since the given time, newest first.
// TODO: Returns example events, because Hanko's free plan has no Admin API access. With access, the DPUse API would
// call 'GET /audit_logs' with 'start_time' and the signed-in user's id as 'actor_user_id', because the API key must
// stay on the server. Hanko returns 20 events a page unless asked for more, and the total in the 'X-Total-Count' header.
export function retrieveAuditLogs(startTime: string): Promise<AuditLog[]> {
    return Promise.resolve(constructSampleAuditLogs().filter((auditLog) => auditLog.created_at >= startTime));
}
