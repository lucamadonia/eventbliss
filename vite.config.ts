import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';

  // A native bundle cannot recover missing build-time API settings at runtime.
  // Fail the release build before packaging an app that opens to a blank screen.
  if (isCapacitorBuild) {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];
    const missing = required.filter((name) => !env[name]?.trim());
    if (missing.length > 0) {
      throw new Error(`Native build is missing required public settings: ${missing.join(', ')}`);
    }
  }

  return ({
  server: {
    host: "127.0.0.1",
    port: 8080,
  },
  plugins: [
    react(),
    ...(isCapacitorBuild ? [] : [VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "apple-touch-icon.png"],
      manifest: {
        name: "EventBliss - Smart Event Planning",
        short_name: "EventBliss",
        description: "Plan bachelor parties, birthdays & group trips with ease",
        theme_color: "#8B5CF6",
        background_color: "#1a1625",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        categories: ["lifestyle", "social", "productivity"],
        screenshots: [
          {
            src: "/og-image.png",
            sizes: "1200x630",
            type: "image/png",
            form_factor: "wide",
          },
        ],
      },
      workbox: {
        // Invitations must reach the current server route. A precached app shell
        // from before that route existed can otherwise display a false 404.
        navigateFallbackDenylist: [/^\/party\/join(?:\/|$)/],
        // Large route imagery is fetched when needed and then covered by the
        // image runtime cache. Preloading every PNG on each PWA update wastes
        // transfer even when guests only open an invitation.
        globPatterns: ["**/*.{js,css,html,ico,svg,woff2,woff,ttf}"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MB limit
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "images-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
        ],
      },
    })]),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Capacitor: iOS 14+ WKWebView / Android System WebView (Chromium 90+).
    // es2020 produces smaller, faster-to-parse output than the esnext default.
    target: ["es2020", "safari14"],
    // Split the monolithic bundle so the initial cold-start chunk is small and
    // heavy deps load on demand. Big win on the WebView's slow parse/exec.
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "motion": ["framer-motion"],
          "supabase": ["@supabase/supabase-js"],
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});
});
