import type { CapacitorConfig } from '@capacitor/cli';

// Empacota o PWA (pasta dist/) como app Android para testes.
// O appId é provisório: trocar quando houver um domínio oficial da Prefeitura.
const config: CapacitorConfig = {
  appId: 'br.ace.nexo',
  appName: 'Minuano',
  webDir: 'dist',
  android: {
    backgroundColor: '#0A2E5C',
  },
  plugins: {
    SystemBars: {
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
