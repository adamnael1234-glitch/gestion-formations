import { Suspense, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Sidebar from './Sidebar'
import Footer from './Footer'
import { PageDecoration } from './Motifs'
import Loader from './Loader'

const CLE_SIDEBAR = 'sidebar-replie'

export default function Layout() {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try { return localStorage.getItem(CLE_SIDEBAR) === '1' } catch { return false }
  })

  useEffect(() => {
    try { localStorage.setItem(CLE_SIDEBAR, isCollapsed ? '1' : '0') } catch { /* ignore */ }
  }, [isCollapsed])

  const basculer = () => setIsCollapsed(v => !v)

  return (
    <div className="app-shell">
      <PageDecoration />
      <Sidebar isCollapsed={isCollapsed} onToggle={basculer} />
      <div className="flex-grow-1 d-flex flex-column min-vh-100">
        <Navbar sidebarCollapsed={isCollapsed} onToggleSidebar={basculer} />
        <main className="app-main flex-grow-1">
          <div className="page-content">
            <Suspense fallback={<Loader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
