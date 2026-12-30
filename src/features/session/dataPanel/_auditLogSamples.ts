// Example events that stand in for Hanko's audit log. None belongs to a real user: the addresses are ones reserved for
// documentation.

// ── Local Framework
import type { AuditLog, AuditLogTypeId } from './_auditLogQuery';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface AuditLogSample {
    deviceId: keyof typeof DEVICES;
    error?: string;
    minutesAgo: number;
    typeId: AuditLogTypeId;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DEVICES = {
    laptop: {
        ipAddress: '192.0.2.24',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
    },
    phone: {
        ipAddress: '198.51.100.87',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
    }
};
const MINUTE_MS = 60_000;
const SAMPLES: AuditLogSample[] = [
    { deviceId: 'phone', minutesAgo: 12, typeId: 'user_logged_out' },
    { deviceId: 'phone', minutesAgo: 47, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 1510, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 1512, error: 'The passcode is invalid.', typeId: 'login_failure' },
    { deviceId: 'laptop', minutesAgo: 2905, typeId: 'user_logged_out' },
    { deviceId: 'laptop', minutesAgo: 3120, typeId: 'login_success' },
    { deviceId: 'phone', minutesAgo: 7260, typeId: 'passkey_created' },
    { deviceId: 'phone', minutesAgo: 7264, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 11_600, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 15_890, typeId: 'user_logged_out' },
    { deviceId: 'laptop', minutesAgo: 16_020, typeId: 'login_success' },
    { deviceId: 'phone', minutesAgo: 20_210, typeId: 'login_success' },
    { deviceId: 'phone', minutesAgo: 20_213, error: 'The passkey could not be verified.', typeId: 'login_failure' },
    { deviceId: 'phone', minutesAgo: 20_215, error: 'The passkey could not be verified.', typeId: 'login_failure' },
    { deviceId: 'laptop', minutesAgo: 27_430, typeId: 'primary_email_changed' },
    { deviceId: 'laptop', minutesAgo: 27_433, typeId: 'email_verified' },
    { deviceId: 'laptop', minutesAgo: 27_436, typeId: 'email_created' },
    { deviceId: 'laptop', minutesAgo: 27_450, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 36_100, typeId: 'passkey_created' },
    { deviceId: 'laptop', minutesAgo: 36_104, typeId: 'login_success' },
    { deviceId: 'laptop', minutesAgo: 36_105, typeId: 'email_verified' },
    { deviceId: 'laptop', minutesAgo: 36_108, typeId: 'user_created' }
];

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Dated back from now, so the chart always has events to show.
export function constructSampleAuditLogs(): AuditLog[] {
    const now = Date.now();
    return SAMPLES.map(({ deviceId, error, minutesAgo, typeId }, index) => {
        const createdAt = new Date(now - minutesAgo * MINUTE_MS).toISOString();
        const sampleNumber = String(index + 1).padStart(12, '0');
        return {
            actor_email: 'user@example.com',
            actor_user_id: '00000000-0000-4000-9000-000000000001',
            created_at: createdAt,
            details: null,
            ...(error != null && { error }),
            id: `00000000-0000-4000-8000-${sampleNumber}`,
            meta_http_request_id: `example-request-${sampleNumber}`,
            meta_source_ip: DEVICES[deviceId].ipAddress,
            meta_user_agent: DEVICES[deviceId].userAgent,
            type: typeId,
            updated_at: createdAt
        };
    });
}
