// ── External Dependencies & Registrations
import browserslist from 'browserslist';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import { getUserAgentRegex } from 'browserslist-useragent-regexp';
import Sonda from 'sonda/vite';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

// ── DPUse Framework
import { recordShippedPackages } from '@dpuse/dpuse-development/vite';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Only the engines worth naming to a user. 'ios_saf' is left out because it shares Safari's version number, and
// showing both would read as two separate requirements.
const BROWSER_DISPLAY_NAMES: Record<string, string | undefined> = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari' };

// Vite's name for each browser in 'browserslist'. Only 'ios_saf' differs.
const BUILD_TARGET_NAMES: Record<string, string | undefined> = { chrome: 'chrome', edge: 'edge', firefox: 'firefox', ios_saf: 'ios', safari: 'safari' };

// ── Derived Configuration ────────────────────────────────────────────────────────────────────────────────────────────

// Everything below comes from 'browserslist' in 'package.json', so the build target, the check that runs in the
// browser and the message the user reads cannot drift apart.
const minimumVersions = new Map<string, number>();
for (const entry of browserslist()) {
    const [name, version] = entry.split(' ', 2);
    const majorVersion = Number(version);
    const lowestSoFar = minimumVersions.get(name);
    if (lowestSoFar === undefined || majorVersion < lowestSoFar) minimumVersions.set(name, majorVersion);
}

const supportedBrowsers: string[] = [];
const buildTarget: string[] = [];
for (const [name, version] of minimumVersions) {
    const displayName = BROWSER_DISPLAY_NAMES[name];
    if (displayName !== undefined) supportedBrowsers.push(`${displayName} ${String(version)}`);

    // A browser Vite has no name for would be left out of the build target without anyone noticing.
    const buildTargetName = BUILD_TARGET_NAMES[name];
    if (buildTargetName === undefined) throw new Error(`'browserslist' names '${name}', which has no build target name.`);
    buildTarget.push(`${buildTargetName}${String(version)}`);
}

// ── Vite Configuration ───────────────────────────────────────────────────────────────────────────────────────────────

const viteConfig = defineConfig({
    build: {
        rolldownOptions: {
            plugins: [Sonda({ filename: 'index', format: 'json', brotli: false, gzip: true, open: false, outputDir: './bundle-analysis-reports/sonda' })]
        },
        sourcemap: 'hidden',
        // Vite does not read 'browserslist', so without this it would transpile to its own lower default.
        target: buildTarget
    },
    define: {
        __SUPPORTED_BROWSERS__: JSON.stringify(supportedBrowsers),
        // Inlined as a regex literal, so nothing from 'browserslist-useragent-regexp' reaches the browser.
        // 'allowHigherVersions' keeps browsers released after this build matching.
        __SUPPORTED_BROWSER_REGEXP__: getUserAgentRegex({ allowHigherVersions: true }).toString()
    },
    // 'recordShippedPackages' writes the record of what the build ships, which 'npm run document' lists licences from.
    plugins: [vue(), /*vueDevTools(),*/ tailwindcss(), cloudflare(), recordShippedPackages()],
    resolve: {
        alias: {
            '~': fileURLToPath(new URL('.', import.meta.url)),
            '@': fileURLToPath(new URL('src', import.meta.url))
        }
    },
    server: {
        headers: {
            'Content-Security-Policy':
                "default-src 'none';" +
                " base-uri 'none';" +
                " connect-src 'self' https://localhost:5173 wss://localhost:5173 data: https://www.dpuse.app https://api.dpuse.app wss://api.dpuse.app https://engine-eu.dpuse.app https://sample-data-eu.dpuse.app https://aed89ef7-2e5e-4e63-ae1a-851bbe2d4bb1.hanko.io wss://dpuse-partykit.terrell-jm.workers.dev;" +
                " font-src 'self';" +
                " form-action 'none';" +
                " frame-ancestors 'none';" +
                " frame-src 'none';" +
                " img-src 'self' blob: data: https://gravatar.com https://www.dpuse.app;" +
                " manifest-src 'self';" +
                " object-src 'none';" +
                " script-src 'self' https://engine-eu.dpuse.app 'wasm-unsafe-eval' 'sha256-HSvgr//xBF8qoKsX1FPA79evG6rtxroRm2NegRE7MHs=';" +
                " style-src 'self' blob: 'unsafe-inline';" + // blob: is for SpeedHighlight in MicroMarkTool; 'unsafe-inline' is required in dev mode as Vite injects Tailwind CSS as inline <style> elements for HMR. Hashes required in production are not required here because of 'unsafe-inline' setting.
                // " style-src ... 'unsafe-hashes' 'sha256-3oFxofzq3N//6J8H86e9ul4WT2OkJrtonB66gn/TLJw=';" + // TODO: Production version to handle WebKit text-overflow:inherit bug. See: https://bugs.webkit.org/show_bug.cgi?id=331695.
                " worker-src 'self' blob:;" +
                ' trusted-types default dompurify dpuse-connector-duckdb-wasm dpuse-engine highcharts vue;' +
                " require-trusted-types-for 'script';",
            'Cross-Origin-Resource-Policy': 'same-origin',
            'Cross-Origin-Opener-Policy': 'same-origin-allow-popups', // '-allow-popups' suffix is required for vendor (Dropbox...) authentication window popups.
            'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self), clipboard-read=(self), clipboard-write=(self)',
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        },
        // Configure localhost deployment to use 'https'. This is required for desktop Safari.
        https: {
            key: '../../localhost/localhost+1-key.pem',
            cert: '../../localhost/localhost+1.pem'
        }
    },
    worker: {
        format: 'es'
    }
});

export default viteConfig;
