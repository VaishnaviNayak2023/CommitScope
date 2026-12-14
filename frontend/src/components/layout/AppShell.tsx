import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export function AppShell() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen flex-col">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] aurora"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] hero-grid opacity-40"
        aria-hidden="true"
      />
      <Navbar />
      <main className="flex-1">
        <div className="container py-8 sm:py-10">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  );
}
