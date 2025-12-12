import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Use (process as any).cwd() to bypass TypeScript error "Property 'cwd' does not exist on type 'Process'"
  const env = loadEnv(mode, (process as any).cwd(), '');
  return {
    plugins: [react()],
    define: {
      // Bu qator process.env.API_KEY ni Vercel/Netlify dan olib kodga qo'shadi
      'process.env.API_KEY': JSON.stringify(env.API_KEY),
      // process.env xatolik bermasligi uchun bo'sh obyekt yaratamiz
      'process.env': {} 
    }
  };
});