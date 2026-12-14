import { NavTabs } from '@/components/common/tabs';

export function ProfileTabs({ username }: { username: string }) {
  return (
    <NavTabs
      items={[
        { to: `/u/${username}`, label: 'Overview', end: true },
        { to: `/u/${username}/repositories`, label: 'Repositories' },
        { to: `/u/${username}/languages`, label: 'Languages' },
        { to: `/u/${username}/activity`, label: 'Activity' },
      ]}
    />
  );
}
