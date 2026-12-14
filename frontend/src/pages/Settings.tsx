import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { KeyRound, Loader2, LogOut, Moon, Sun, UserCog } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Button } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { Label } from '@/components/common/label';
import { Badge } from '@/components/common/badge';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { updateName, updatePassword } from '@/services/users';
import { getApiErrorMessage } from '@/services/api';
import { formatDate } from '@/lib/utils';

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(72, 'Password must be 72 characters or fewer.')
      .regex(/[A-Za-z]/, 'Password must include at least one letter.')
      .regex(/\d/, 'Password must include at least one number.'),
    confirmPassword: z.string().min(1, 'Confirm the new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type NameValues = z.infer<typeof nameSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

export function Settings() {
  const { user, logout, isLoggingOut, refresh } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const nameForm = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    values: { name: user?.name ?? '' },
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSaveName = async (values: NameValues) => {
    try {
      await updateName(values.name);
      await refresh();
      toast.success('Profile name updated.');
    } catch (error) {
      nameForm.setError('root', { message: getApiErrorMessage(error) });
    }
  };

  const onChangePassword = async (values: PasswordValues) => {
    try {
      await updatePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      passwordForm.reset();
      toast.success('Password changed.');
    } catch (error) {
      passwordForm.setError('root', { message: getApiErrorMessage(error) });
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Account preferences"
        description="Manage your optional account. Public profile analysis works without signing in."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-primary" /> Account
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <dl className="grid gap-3 rounded-xl border border-border/60 bg-secondary/20 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="mt-0.5 truncate font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Member since</dt>
              <dd className="mt-0.5 font-medium">{formatDate(user.createdAt)}</dd>
            </div>
          </dl>

          <form onSubmit={nameForm.handleSubmit(onSaveName)} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Display name</Label>
              <Input id="settings-name" invalid={Boolean(nameForm.formState.errors.name)} {...nameForm.register('name')} />
              {nameForm.formState.errors.name ? (
                <p className="text-xs text-destructive">{nameForm.formState.errors.name.message}</p>
              ) : null}
            </div>
            {nameForm.formState.errors.root ? (
              <p className="text-xs text-destructive">{nameForm.formState.errors.root.message}</p>
            ) : null}
            <Button type="submit" size="sm" disabled={nameForm.formState.isSubmitting}>
              {nameForm.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save name
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" /> Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                invalid={Boolean(passwordForm.formState.errors.currentPassword)}
                {...passwordForm.register('currentPassword')}
              />
              {passwordForm.formState.errors.currentPassword ? (
                <p className="text-xs text-destructive">{passwordForm.formState.errors.currentPassword.message}</p>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  invalid={Boolean(passwordForm.formState.errors.newPassword)}
                  {...passwordForm.register('newPassword')}
                />
                {passwordForm.formState.errors.newPassword ? (
                  <p className="text-xs text-destructive">{passwordForm.formState.errors.newPassword.message}</p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirm new password</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  invalid={Boolean(passwordForm.formState.errors.confirmPassword)}
                  {...passwordForm.register('confirmPassword')}
                />
                {passwordForm.formState.errors.confirmPassword ? (
                  <p className="text-xs text-destructive">{passwordForm.formState.errors.confirmPassword.message}</p>
                ) : null}
              </div>
            </div>
            {passwordForm.formState.errors.root ? (
              <p className="text-xs text-destructive">{passwordForm.formState.errors.root.message}</p>
            ) : null}
            <Button type="submit" size="sm" disabled={passwordForm.formState.isSubmitting}>
              {passwordForm.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Change password
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-muted-foreground">Choose how the interface looks on this device.</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant={theme === 'dark' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
              >
                <Moon className="h-4 w-4" /> Dark
              </Button>
              <Button
                variant={theme === 'light' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
              >
                <Sun className="h-4 w-4" /> Light
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            Signed in as <Badge variant="secondary">{user.email}</Badge>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={isLoggingOut}
            onClick={async () => {
              try {
                await logout();
                toast.success('Signed out.');
                navigate('/');
              } catch {
                toast.error('Could not sign out. Please try again.');
              }
            }}
          >
            {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
