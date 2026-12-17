import react from '@vitejs/plugin-react'
// Accounts live on Cloudflare, so on this computer they come from the live site. For your own: SIP_ACCOUNTS=http://localhost:8788. With "off" there are none, and the dashboard asks for a wallet.
export default { plugins: [react()], server: { proxy: process.env.SIP_ACCOUNTS === 'off' ? {} : { '/api': { target: process.env.SIP_ACCOUNTS ?? 'https://sipx.pages.dev', changeOrigin: true } } } }
