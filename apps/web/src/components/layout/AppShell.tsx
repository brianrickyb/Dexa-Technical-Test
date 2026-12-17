import { NavLink, Outlet, useNavigation } from 'react-router';
import { useAuth } from '../../features/auth/auth-context.ts';
import { useMe } from '../../features/auth/use-me.ts';
import { cx } from '../../lib/cx.ts';
import { ROLE_LABELS } from '../../lib/types.ts';
import { Badge, SignOutIcon, Skeleton } from '../ui/index.ts';

export interface NavItem {
  to: string;
  label: string;
  /** Match only the exact path (for index-like routes). */
  end?: boolean;
}

/**
 * Shell shared by both portals: a flush top bar with a hairline rule,
 * the portal's links (a Dexa red underline marks the active one), and the
 * signed-in user on the right. On phones the links drop to a second row.
 */
export function AppShell({ portal, nav }: { portal: string; nav: NavItem[] }) {
  const { session, logout } = useAuth();
  const me = useMe();
  const navigation = useNavigation();
  const name = me.data?.employee?.fullName ?? session?.user.email ?? '';

  const links = nav.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cx(
          'relative flex h-full items-center px-1 text-sm whitespace-nowrap transition-colors duration-[var(--dur-fast)]',
          'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors',
          isActive
            ? 'font-medium text-ink after:bg-accent'
            : 'text-muted after:bg-transparent hover:text-ink hover:after:bg-rule-2',
        )
      }
    >
      {item.label}
    </NavLink>
  ));

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-sm text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur-sm">
        {/* Thin red bar while the next page's code loads. */}
        <div
          aria-hidden="true"
          className={cx(
            'absolute inset-x-0 top-0 h-0.5 origin-left bg-accent transition-[opacity,transform] duration-[var(--dur-base)] ease-out',
            navigation.state === 'loading' ? 'scale-x-75 opacity-100' : 'scale-x-0 opacity-0',
          )}
        />
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <p className="flex shrink-0 items-center gap-2 font-display text-[15px] font-semibold text-ink">
            <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-brand" />
            <span>
              Dexa <span className="font-normal text-muted">· {portal}</span>
            </span>
          </p>
          <nav aria-label="Main" className="hidden h-full items-stretch gap-5 sm:flex">
            {links}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right md:block">
              {me.isPending ? (
                <Skeleton className="h-3.5 w-28" />
              ) : (
                <p className="truncate text-[13px] font-medium text-ink">{name}</p>
              )}
            </div>
            {session && (
              <span className="hidden sm:block">
                <Badge tone={session.user.role === 'HR_ADMIN' ? 'info' : 'neutral'}>
                  {ROLE_LABELS[session.user.role]}
                </Badge>
              </span>
            )}
            <button
              type="button"
              onClick={logout}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] whitespace-nowrap text-muted transition-colors duration-[var(--dur-fast)] hover:bg-paper-2 hover:text-ink active:bg-paper-3"
            >
              <SignOutIcon />
              Sign out
            </button>
          </div>
        </div>
        <nav
          aria-label="Main"
          className="flex h-11 items-stretch gap-5 overflow-x-auto overflow-y-hidden border-t border-rule px-4 sm:hidden"
        >
          {links}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
