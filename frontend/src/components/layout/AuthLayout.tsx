import { Link, Outlet } from 'react-router-dom';
import { Github, ArrowLeft } from 'lucide-react';
import { ThemeToggle } from '@/components/common/theme-toggle';

export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-full aurora"
        aria-hidden="true"
      />
      <header className="border-b border-border/50">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600">
              <Github className="h-5 w-5 text-white" />
            </span>
            <span className="text-sm font-bold">GitHub Profile Analyzer</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to analysis
            </Link>
          </div>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Outlet />
      </main>
      <footer className="border-t border-border/50 py-4 text-center text-xs text-muted-foreground">
        Public GitHub analysis is always free. Accounts are optional and only add saved profiles and history.
      </footer>
    </div>
  );
}
