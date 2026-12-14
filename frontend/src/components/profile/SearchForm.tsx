import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, AtSign, Search, Sparkles } from 'lucide-react';
import { Button } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { GITHUB_USERNAME_REGEX, cn } from '@/lib/utils';

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Enter a GitHub username.')
    .max(39, 'GitHub usernames are at most 39 characters.')
    .regex(
      GITHUB_USERNAME_REGEX,
      'Use letters, numbers and single hyphens; the name cannot start or end with a hyphen.',
    ),
});

type FormValues = z.infer<typeof schema>;

interface SearchFormProps {
  initialValue?: string;
  size?: 'default' | 'lg';
  autoFocus?: boolean;
  className?: string;
  buttonLabel?: string;
  placeholder?: string;
}

export function SearchForm({
  initialValue = '',
  size = 'default',
  autoFocus = false,
  className,
  buttonLabel = 'Analyze profile',
  placeholder = 'Enter a GitHub username',
}: SearchFormProps) {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: initialValue },
    mode: 'onSubmit',
  });

  const onSubmit = (values: FormValues) => {
    navigate(`/u/${values.username.trim().toLowerCase()}`);
  };

  const inputHeight = size === 'lg' ? 'h-12 text-base' : 'h-11';

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className={cn('w-full', className)}
      role="search"
      aria-label="Analyze a GitHub profile"
      noValidate
    >
      <div
        className={cn(
          'flex flex-col gap-2 rounded-xl border border-border/80 bg-card/70 p-2 shadow-card backdrop-blur-sm sm:flex-row sm:items-center',
          size === 'lg' && 'sm:p-2.5',
        )}
      >
        <div className="relative flex-1">
          <AtSign
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            {...register('username')}
            id="github-username"
            autoFocus={autoFocus}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={placeholder}
            aria-label="GitHub username"
            aria-invalid={Boolean(errors.username)}
            className={cn('border-transparent bg-transparent pl-9 shadow-none focus-visible:ring-0', inputHeight)}
          />
        </div>
        <Button
          type="submit"
          variant="gradient"
          size={size === 'lg' ? 'lg' : 'default'}
          disabled={isSubmitting}
          className="shrink-0"
        >
          {size === 'lg' ? <Sparkles className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          {buttonLabel}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
      {errors.username ? (
        <p className="mt-2 px-1 text-xs font-medium text-destructive" role="alert">
          {errors.username.message}
        </p>
      ) : null}
    </form>
  );
}
