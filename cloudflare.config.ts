// ── External Dependencies & Registrations
import { bindings, defineConfig } from 'cf/config';

// ── Cloudflare Configuration ─────────────────────────────────────────────────────────────────────────────────────────

const cloudflareConfig = defineConfig({
    worker: {
        name: 'dpuse-app',
        compatibilityDate: '2026-07-01', // Cloudflare recommends keeping this within ~30 days of today so you receive current runtime fixes and features for Workers and Durable Objects.
        entrypoint: 'server/index.ts',
        assets: {
            notFoundHandling: 'single-page-application',
            runWorkerFirst: false // ["/"] // ["/", "!/assets/*", "!/favicon*", "!/manifest*", "!/robots*", "!/pwa*", "!/maskable*", "!/apple*"]
        },
        observability: {
            enabled: true
        },
        domains: ['my.dpuse.app'],
        placement: {
            mode: 'off'
        },
        previewUrls: false, // Preview URLs are on workers.dev, which would bypass the dpuse.app zone's security rules.
        workersDev: false, // The workers.dev address would bypass the dpuse.app zone's security rules.
        env: {
            ASSETS: bindings.assets()
        }
    }
});

export default cloudflareConfig;
