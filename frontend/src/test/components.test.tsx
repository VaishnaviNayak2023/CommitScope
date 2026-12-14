import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SearchForm } from '@/components/profile/SearchForm';
import { ScoreGauge } from '@/components/common/score-gauge';
import { EmptyState } from '@/components/common/empty-state';
import { Badge } from '@/components/common/badge';
import { FolderGit2 } from 'lucide-react';

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

describe('SearchForm', () => {
  it('navigates to the profile route for a valid username', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SearchForm />
        <LocationProbe />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('GitHub username'), 'Octocat');
    await user.click(screen.getByRole('button', { name: /analyze profile/i }));

    expect(screen.getByTestId('location')).toHaveTextContent('/u/octocat');
  });

  it('shows a validation message for an invalid username', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SearchForm />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('GitHub username'), '-bad-name');
    await user.click(screen.getByRole('button', { name: /analyze profile/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/letters, numbers and single hyphens/i);
  });

  it('rejects an empty submission', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SearchForm />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /analyze profile/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/enter a github username/i);
  });
});

describe('ScoreGauge', () => {
  it('renders the score, grade and accessible label', () => {
    render(<ScoreGauge score={72.4} grade="Strong" />);
    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText('Strong')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      'GitHub Activity Score: 72 out of 100, Strong',
    );
  });

  it('clamps out-of-range scores', () => {
    render(<ScoreGauge score={140} showGrade={false} />);
    expect(screen.getByText('100')).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders title, description and icon', () => {
    render(
      <EmptyState
        icon={FolderGit2}
        title="No repositories"
        description="Try a different filter."
        action={<button type="button">Reset</button>}
      />,
    );
    expect(screen.getByText('No repositories')).toBeInTheDocument();
    expect(screen.getByText('Try a different filter.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
  });
});

describe('Badge', () => {
  it('renders its content with variant classes', () => {
    render(<Badge variant="success">Active</Badge>);
    const badge = screen.getByText('Active');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-success');
  });
});
