// How the session history shows each type of event Hanko records: its name, and the group it is filtered and coloured
// by.

// ── Local Framework
import type { AuditLogTypeId } from '../_auditLogQuery';
import type { TEXT } from './AuditLogList_.json';
import type { ToneId } from './activityEvent';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type AuditLogGroupId = 'accountChange' | 'failure' | 'signIn' | 'signOut';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const AUDIT_LOG_GROUP_IDS: AuditLogGroupId[] = ['signIn', 'signOut', 'accountChange', 'failure'];

// Each group borrows the colour of one of Axiom's types, so both services' charts look alike and what went wrong is red
// in both.
export const AUDIT_LOG_GROUP_TONE_IDS: Record<AuditLogGroupId, ToneId> = { accountChange: 'action', failure: 'error', signIn: 'page', signOut: 'performance' };

export const AUDIT_LOG_TYPE_CONFIGS: Record<AuditLogTypeId, { groupId: AuditLogGroupId; labelKey: keyof typeof TEXT }> = {
    email_created: { groupId: 'accountChange', labelKey: 'emailCreated.label' },
    email_deleted: { groupId: 'accountChange', labelKey: 'emailDeleted.label' },
    email_verified: { groupId: 'accountChange', labelKey: 'emailVerified.label' },
    login_failure: { groupId: 'failure', labelKey: 'loginFailure.label' },
    login_success: { groupId: 'signIn', labelKey: 'loginSuccess.label' },
    otp_created: { groupId: 'accountChange', labelKey: 'otpCreated.label' },
    passcode_login_final_failed: { groupId: 'failure', labelKey: 'passcodeLoginFinalFailed.label' },
    passcode_login_final_succeeded: { groupId: 'signIn', labelKey: 'passcodeLoginFinalSucceeded.label' },
    passcode_login_init_failed: { groupId: 'failure', labelKey: 'passcodeLoginInitFailed.label' },
    passcode_login_init_succeeded: { groupId: 'signIn', labelKey: 'passcodeLoginInitSucceeded.label' },
    passkey_created: { groupId: 'accountChange', labelKey: 'passkeyCreated.label' },
    passkey_deleted: { groupId: 'accountChange', labelKey: 'passkeyDeleted.label' },
    password_changed: { groupId: 'accountChange', labelKey: 'passwordChanged.label' },
    password_deleted: { groupId: 'accountChange', labelKey: 'passwordDeleted.label' },
    password_login_failed: { groupId: 'failure', labelKey: 'passwordLoginFailed.label' },
    password_login_succeeded: { groupId: 'signIn', labelKey: 'passwordLoginSucceeded.label' },
    password_set_failed: { groupId: 'failure', labelKey: 'passwordSetFailed.label' },
    password_set_succeeded: { groupId: 'accountChange', labelKey: 'passwordSetSucceeded.label' },
    primary_email_changed: { groupId: 'accountChange', labelKey: 'primaryEmailChanged.label' },
    security_key_created: { groupId: 'accountChange', labelKey: 'securityKeyCreated.label' },
    security_notification_sent: { groupId: 'accountChange', labelKey: 'securityNotificationSent.label' },
    thirdparty_linking_succeeded: { groupId: 'accountChange', labelKey: 'thirdpartyLinkingSucceeded.label' },
    thirdparty_signin_signup_failed: { groupId: 'failure', labelKey: 'thirdpartySigninSignupFailed.label' },
    thirdparty_signin_succeeded: { groupId: 'signIn', labelKey: 'thirdpartySigninSucceeded.label' },
    thirdparty_signup_succeeded: { groupId: 'accountChange', labelKey: 'thirdpartySignupSucceeded.label' },
    token_exchange_failed: { groupId: 'failure', labelKey: 'tokenExchangeFailed.label' },
    token_exchange_succeeded: { groupId: 'signIn', labelKey: 'tokenExchangeSucceeded.label' },
    user_created: { groupId: 'accountChange', labelKey: 'userCreated.label' },
    user_deleted: { groupId: 'accountChange', labelKey: 'userDeleted.label' },
    user_logged_out: { groupId: 'signOut', labelKey: 'userLoggedOut.label' },
    username_changed: { groupId: 'accountChange', labelKey: 'usernameChanged.label' },
    username_deleted: { groupId: 'accountChange', labelKey: 'usernameDeleted.label' },
    webauthn_authentication_final_failed: { groupId: 'failure', labelKey: 'webauthnAuthenticationFinalFailed.label' },
    webauthn_authentication_final_succeeded: { groupId: 'signIn', labelKey: 'webauthnAuthenticationFinalSucceeded.label' },
    webauthn_authentication_init_failed: { groupId: 'failure', labelKey: 'webauthnAuthenticationInitFailed.label' },
    webauthn_authentication_init_succeeded: { groupId: 'signIn', labelKey: 'webauthnAuthenticationInitSucceeded.label' },
    webauthn_credential_deleted: { groupId: 'accountChange', labelKey: 'webauthnCredentialDeleted.label' },
    webauthn_credential_updated: { groupId: 'accountChange', labelKey: 'webauthnCredentialUpdated.label' },
    webauthn_registration_final_failed: { groupId: 'failure', labelKey: 'webauthnRegistrationFinalFailed.label' },
    webauthn_registration_final_succeeded: { groupId: 'accountChange', labelKey: 'webauthnRegistrationFinalSucceeded.label' },
    webauthn_registration_init_failed: { groupId: 'failure', labelKey: 'webauthnRegistrationInitFailed.label' },
    webauthn_registration_init_succeeded: { groupId: 'accountChange', labelKey: 'webauthnRegistrationInitSucceeded.label' }
};
