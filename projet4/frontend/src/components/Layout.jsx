import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Sidebar from './Sidebar'
import Footer from './Footer'
import { PageDecoration } from './Motifs'
import Loader from './Loader'

export default function Layout() {
  return (
    <div className="app-shell">
      <PageDecoration />
      <Sidebar />
      <div className="flex-grow-1 d-flex flex-column min-vh-100">
        <Navbar />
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
