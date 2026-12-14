import {
  Activity,
  ArrowRight,
  BarChart3,
  Code2,
  Database,
  Download,
  FileSearch,
  Gauge,
  GitCompareArrows,
  Github,
  Layers,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SearchForm } from '@/components/profile/SearchForm';
import { Badge } from '@/components/common/badge';
import { Card } from '@/components/common/card';
import { buttonVariants } from '@/components/common/button';
import { cn } from '@/lib/utils';

const examples = ['torvalds', 'gaearon', 'sindresorhus', 'octocat'];

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const features: Feature[] = [
  {
    icon: UserRound,
    title: 'Complete profile intelligence',
    description:
      'Avatar, bio, location, company, account age, followers and a profile-completeness breakdown — all from the official GitHub user endpoint.',
  },
  {
    icon: FileSearch,
    title: 'Repository explorer',
    description:
      'Search, filter and sort public repositories by stars, forks, language, recency, archive status and fork status, with pagination.',
  },
  {
    icon: Code2,
    title: 'Real language distribution',
    description:
      'Byte shares from GitHub’s languages endpoint, kept separate from the number of repositories using each language. No rounding tricks.',
  },
  {
    icon: Activity,
    title: 'Recent activity signals',
    description:
      'Public pushes, pull requests, issues, stars and releases from GitHub’s events feed — clearly labeled as a limited recent snapshot.',
  },
  {
    icon: Gauge,
    title: 'Transparent activity score',
    description:
      'A documented 0–100 score with six visible components, log-scaled repository signals and an explicit confidence level.',
  },
  {
    icon: GitCompareArrows,
    title: 'Compare and export',
    description:
      'Compare two developers side by side, share analysis URLs, print a report, or download PDF and CSV files generated from live data.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Enter a public username',
    description: 'No signup required. We validate the username and fetch the public profile directly from GitHub.',
    icon: Search,
  },
  {
    number: '02',
    title: 'We aggregate the data',
    description:
      'Profile, repositories, languages and recent events are collected once, cached, and reused across every chart and metric.',
    icon: Database,
  },
  {
    number: '03',
    title: 'Explore, compare, export',
    description:
      'Dig into repositories and languages, read generated insights, compare two accounts, and export a report you can share.',
    icon: BarChart3,
  },
];

const scoreWeights = [
  { label: 'Stars received', max: 20 },
  { label: 'Forks received', max: 10 },
  { label: 'Repository activity', max: 20 },
  { label: 'Repository maintenance', max: 15 },
  { label: 'Language diversity', max: 15 },
  { label: 'Recent public activity', max: 20 },
];

const benefitFacts = [
  { value: 'Live', label: 'Official GitHub REST API', icon: Zap },
  { value: '6', label: 'Weighted score components', icon: Gauge },
  { value: '40', label: 'Language samples per analysis', icon: Code2 },
  { value: '0', label: 'Fabricated contributions', icon: ShieldCheck },
];

export function Home() {
  return (
    <div className="space-y-20 pb-10 sm:space-y-28">
      {/* Hero */}
      <section className="relative mx-auto max-w-5xl pt-8 text-center sm:pt-16">
        <Badge variant="outline" className="mx-auto flex w-fit items-center gap-1.5 px-3 py-1 text-xs">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          Powered by the official GitHub REST API
        </Badge>

        <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
          Understand Your <span className="gradient-text">GitHub Journey.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
          Turn any public GitHub profile into clear developer insights. Explore repositories, language
          distribution and recent activity — then understand the signals behind a transparent activity score.
        </p>

        <div className="mx-auto mt-8 max-w-2xl">
          <SearchForm size="lg" autoFocus />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <span>Try an example:</span>
          {examples.map((username) => (
            <Link
              key={username}
              to={`/u/${username}`}
              className="rounded-full border border-border/70 bg-card/50 px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              @{username}
            </Link>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> No account required for analysis
          </span>
          <span className="flex items-center gap-1.5">
            <LockKeyhole className="h-3.5 w-3.5 text-success" /> Public data only
          </span>
          <span className="flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5 text-accent" /> PDF and CSV exports
          </span>
        </div>
      </section>

      {/* Benefit stats */}
      <section aria-label="Platform facts">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {benefitFacts.map((fact) => (
            <Card key={fact.label} className="flex items-center gap-4 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <fact.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xl font-bold leading-none">{fact.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{fact.label}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-heading">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Everything in one place</p>
          <h2 id="features-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            A real analytics workspace, not a vanity card
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Every number is derived from GitHub’s public API. Every limitation is stated in the interface.
          </p>
        </div>

        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card
              key={feature.title}
              className="group p-6 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-glow"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <feature.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">How it works</p>
            <h2 id="how-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              From username to insight in seconds
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              One aggregation layer fetches and reuses GitHub data efficiently, so charts do not trigger
              duplicate API calls and rate limits are respected.
            </p>
            <Link
              to="/compare"
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-6')}
            >
              <GitCompareArrows className="h-4 w-4" /> Compare two developers
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {steps.map((step) => (
              <Card key={step.number} className="flex gap-4 p-5">
                <div className="flex flex-col items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/20 to-blue-600/20 text-primary">
                    <step.icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">{step.number}</span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {step.description}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Score methodology */}
      <section aria-labelledby="score-heading">
        <Card className="overflow-hidden">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2 lg:p-10">
            <div>
              <Badge variant="accent">Methodology, in the open</Badge>
              <h2 id="score-heading" className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                A GitHub Activity Score you can actually inspect
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                The score is a weighted sum of public signals, capped at 100. Repository count is log-scaled
                and worth at most 15 points, so thousands of empty repositories cannot manufacture a high
                score. Stars and forks are log-scaled too.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                It is explicitly <span className="font-semibold text-foreground">not</span> a measure of coding
                ability, code quality, seniority or employability. If recent events are unavailable, the score
                lowers its own confidence rather than inventing activity.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Badge variant="outline">Log-scaled</Badge>
                <Badge variant="outline">Forks excluded from maintenance</Badge>
                <Badge variant="outline">Confidence reported</Badge>
                <Badge variant="outline">0–100</Badge>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-secondary/20 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Score components
              </p>
              <ul className="mt-4 space-y-3">
                {scoreWeights.map((weight) => (
                  <li key={weight.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{weight.label}</span>
                      <span className="tabular-nums text-muted-foreground">{weight.max} pts</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                        style={{ width: `${weight.max}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Recent activity relies on GitHub’s limited public events feed. Stars, forks and repository
                metadata come from the REST API. Nothing is inferred from private data.
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* Limitations / trust */}
      <section aria-labelledby="trust-heading" className="grid gap-4 md:grid-cols-3">
        <Card className="p-6 md:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-success" />
            <h2 id="trust-heading" className="text-lg font-semibold">
              Honest data, clearly bounded
            </h2>
          </div>
          <div className="mt-4 grid gap-4 text-sm leading-relaxed text-muted-foreground sm:grid-cols-2">
            <p>
              GitHub’s public events API exposes a recent window (at most 300 events, typically ~90 days). It
              is not a complete contribution history, and we never present it as one.
            </p>
            <p>
              Repository totals cover up to the 300 most recently updated public repositories. Language
              analysis samples up to 40 relevant original repositories to respect rate limits.
            </p>
            <p>
              Forked and archived repositories are handled explicitly. Fork counts do not inflate language or
              maintenance metrics.
            </p>
            <p>
              Without a backend GitHub token, GitHub allows 60 requests per hour per IP. Configure a token to
              raise that limit to 5,000 requests per hour.
            </p>
          </div>
        </Card>
        <Card className="flex flex-col justify-between p-6">
          <div>
            <h3 className="text-sm font-semibold">Good data hygiene</h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> Tokens stay on the server.
              </li>
              <li className="flex gap-2">
                <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> No private repository access.
              </li>
              <li className="flex gap-2">
                <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" /> Community metrics are context,
                not quality scores.
              </li>
              <li className="flex gap-2">
                <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> Cached, deduplicated upstream
                requests.
              </li>
            </ul>
          </div>
          <a
            href="https://docs.github.com/en/rest"
            target="_blank"
            rel="noreferrer noopener"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
          >
            <Github className="h-3.5 w-3.5" /> Read the GitHub REST docs
            <ArrowRight className="h-3 w-3" />
          </a>
        </Card>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-violet-600/15 via-card to-blue-600/10 px-6 py-12 text-center sm:px-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-blue-500/20 blur-3xl" />
        <h2 className="relative text-2xl font-bold tracking-tight sm:text-3xl">
          Start with a username. Get evidence, not vibes.
        </h2>
        <p className="relative mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
          Analyze any public GitHub profile, then save it to your account if you want to come back later.
        </p>
        <div className="relative mx-auto mt-6 max-w-xl">
          <SearchForm buttonLabel="Analyze now" />
        </div>
        <Link
          to="/register"
          className="relative mt-4 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Optional: create a free account for saved profiles <ArrowRight className="h-3 w-3" />
        </Link>
      </section>
    </div>
  );
}
