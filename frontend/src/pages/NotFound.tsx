import { Link } from 'react-router-dom';
import { Compass, Home as HomeIcon, Search } from 'lucide-react';
import { buttonVariants } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { cn } from '@/lib/utils';

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <Card className="w-full p-8 sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-6 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Error 404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">This page wandered off</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you requested does not exist. You can head home and analyze a GitHub profile instead.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link to="/" className={cn(buttonVariants({ variant: 'gradient', size: 'sm' }))}>
            <HomeIcon className="h-4 w-4" /> Go home
          </Link>
          <Link to="/compare" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            <Search className="h-4 w-4" /> Compare developers
          </Link>
        </div>
      </Card>
    </div>
  );
}
