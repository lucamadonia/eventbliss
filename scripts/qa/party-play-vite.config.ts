import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
// Party-Play QA server only: PGlite RPC bridge + synthetic realtime broker + switchable auth.
// Production builds never load these adapters.
export default defineConfig({ plugins:[react()], cacheDir:'node_modules/.vite-party-play',
  define:{'import.meta.env.VITE_AGENDA_PUSH_ENABLED':'"true"'},
  optimizeDeps:{entries:['scripts/qa/party-play.html']},
  server:{host:'127.0.0.1',port:5186}, resolve:{dedupe:['react','react-dom'],alias:[
  {find:'@/integrations/supabase/client',replacement:path.resolve('scripts/qa/party-play-client.ts')},
  {find:'@/components/auth/AuthProvider',replacement:path.resolve('scripts/qa/FixtureAuthProvider.tsx')},
  {find:'@/components/auth/auth-context',replacement:path.resolve('scripts/qa/party-play-auth.tsx')},
  {find:'@/lib/platform',replacement:path.resolve('scripts/qa/controller-platform.ts')},
  {find:'@capacitor/local-notifications',replacement:path.resolve('scripts/qa/agenda-notifications.ts')},
  {find:'@',replacement:path.resolve('src')},
]}});
