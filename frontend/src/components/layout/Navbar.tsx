import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Github, LogOut, Menu, Settings, Bookmark, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { ThemeToggle } from '@/components/common/theme-toggle';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { Button, buttonVariants } from '@/components/common/button';
import { UserAvatar } from '@/components/common/user-avatar';
import { Skeleton } from '@/components/common/skeleton';
import { cn } from '@/lib/utils';

function UserMenu() {
  const { user, logout, isLoggingOut } = useAuth();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border border-border/70 bg-card/60 p-1 pr-2.5 transition-colors hover:border-primary/40"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.accountMenu')}
      >
        <UserAvatar name={user.name} username={user.email} size="sm" />
        <span className="hidden max-w-[120px] truncate text-xs font-medium sm:block">{user.name}</span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-2xl"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <div className="my-1 h-px bg-border" />
          <Link
            to="/saved"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Bookmark className="h-4 w-4" /> {t('nav.savedProfiles')}
          </Link>
          <Link
            to="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Settings className="h-4 w-4" /> {t('nav.settings')}
          </Link>
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            role="menuitem"
            disabled={isLoggingOut}
            onClick={async () => {
              setOpen(false);
              try {
                await logout();
                toast.success('Signed out.');
                navigate('/');
              } catch {
                toast.error('Could not sign out. Please try again.');
              }
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" /> {isLoggingOut ? t('nav.signingOut') : t('nav.signOut')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Navbar() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { to: '/', label: t('nav.analyze'), end: true },
    { to: '/compare', label: t('nav.compare') },
    { to: '/org', label: t('nav.organizations') },
  ];

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 shadow-lg shadow-violet-950/30">
            <Github className="h-5 w-5 text-white" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold leading-tight">GitHub Profile Analyzer</span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground sm:block">
              {t('nav.tagline')}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground',
                  isActive && 'bg-secondary/70 text-foreground',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
          {user ? (
            <NavLink
              to="/saved"
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground',
                  isActive && 'bg-secondary/70 text-foreground',
                )
              }
            >
              {t('nav.saved')}
            </NavLink>
          ) : null}
        </nav>

        <div className="flex items-center gap-1.5">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <ThemeToggle />
          {isLoading ? (
            <Skeleton className="h-9 w-9 rounded-full" />
          ) : user ? (
            <div className="hidden md:block">
              <UserMenu />
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 md:flex">
              <Link to="/login" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
                {t('nav.signIn')}
              </Link>
              <Link to="/register" className={cn(buttonVariants({ variant: 'gradient', size: 'sm' }))}>
                {t('nav.createAccount')}
              </Link>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border/60 bg-background/95 md:hidden">
          <nav className="container flex flex-col gap-1 py-4" aria-label="Mobile navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                    isActive && 'bg-secondary text-foreground',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink
                  to="/saved"
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                >
                  {t('nav.savedProfiles')}
                </NavLink>
                <NavLink
                  to="/settings"
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                >
                  {t('nav.settings')}
                </NavLink>
                <div className="mt-1 border-t border-border/60 px-3 pt-3 text-xs text-muted-foreground">
                  {t('nav.signedInAs')} <span className="font-medium text-foreground">{user.name}</span>
                </div>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link
                  to="/login"
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'flex-1')}
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/register"
                  className={cn(buttonVariants({ variant: 'gradient', size: 'sm' }), 'flex-1')}
                >
                  {t('nav.createAccount')}
                </Link>
              </div>
            )}
            <div className="mt-3">
              <LanguageSwitcher />
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
