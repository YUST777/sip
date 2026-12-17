import react from '@vitejs/plugin-react'
// Accounts live on Cloudflare, so on this computer they come from the live site. For your own: SIP_ACCOUNTS=http://localhost:8788
export default { plugins: [react()], server: { proxy: { '/api': { target: process.env.SIP_ACCOUNTS ?? 'https://sipx.pages.dev', changeOrigin: true } } } }
