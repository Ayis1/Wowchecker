import './assets/main.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      // keep unmounted views' data warm for an hour (default 5 min dropped a
      // profile's cache while you were off in Compare, forcing a full skeleton
      // reload on return even though the server cache still had everything)
      gcTime: 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
})

// dev-only: lets CDP scripts inspect query states (which queries are fetching
// and why) without a devtools panel
if (import.meta.env.DEV) (window as unknown as { __qc: QueryClient }).__qc = queryClient

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
)
