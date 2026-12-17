import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Link, RouterProvider, createRootRoute, createRoute, createRouter, lazyRouteComponent } from '@tanstack/react-router'
import { Landing } from './landing.jsx'
import './style.css'

const root = createRootRoute({ notFoundComponent: () => <section className="hero lost"><h1>Nothing here.</h1><p className="actions"><Link className="pill" to="/">Go to the start</Link></p></section> })
const page = (parent, path, component) => createRoute({ getParentRoute: () => parent, path, component })
// The dashboard brings the whole Stellar library, so it only loads when someone opens it.
const dash = name => lazyRouteComponent(() => import('./dashboard.jsx'), name)
const app = page(root, '/app', dash('Dashboard'))
const read = name => lazyRouteComponent(() => import('./read.jsx'), name)
const routeTree = root.addChildren([
  page(root, '/proof', read('Proof')), page(root, '/docs', read('Docs')), page(root, '/docs/$page', read('Docs')),
  page(root, '/', Landing),
  app.addChildren([page(app, '/', dash('Overview')), page(app, '/keys', dash('Keys')), page(app, '/usage', dash('Usage')), page(app, '/payments', dash('Payments')), page(app, '/setup', dash('Setup')), page(app, '/connect', dash('Connect'))]),
])
const router = createRouter({ routeTree, scrollRestoration: true })

// "always": our own server is on this computer, and a payment must never wait for the internet and then go out by itself.
const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: 'always', staleTime: 5_000 }, mutations: { networkMode: 'always' } } })

createRoot(document.getElementById('root')).render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
