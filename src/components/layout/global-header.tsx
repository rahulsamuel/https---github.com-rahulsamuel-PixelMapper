'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, User, ShieldCheck, Menu, X, Package, Plus, Receipt, Cpu, Cable, Server, Box, LineChart, MessageSquare, Boxes } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { getAccessState } from '@/lib/subscription';
import { useHiddenTabsStore, type TabKey } from '@/lib/tab-visibility';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

function getInitials(email: string | undefined): string {
  if (!email) return '?';
  const parts = email.split('@')[0].split(/[._\-]/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}

const adminItems = [
  { href: '/admin/products',            label: 'LED Products',    icon: Package },
  { href: '/admin/processors',          label: 'Processors',      icon: Cpu },
  { href: '/admin/signal-flow-devices', label: 'SF Devices',      icon: Cable },
  { href: '/admin/rack-equipment',      label: 'Rack Equipment',  icon: Server },
  { href: '/admin/models',              label: '3D Models',       icon: Box },
  { href: '/admin/tracking',            label: 'Tracking',        icon: LineChart },
  { href: '/admin/feedback',            label: 'Feedback',        icon: MessageSquare },
];

const navItems: { href: string; label: string; tab: TabKey }[] = [
  { href: '/app',          label: 'Pixel Map', tab: 'pixel-map' },
  { href: '/calculator',   label: 'LED Calculator', tab: 'calculator' },
  { href: '/power-data',   label: 'Power & Data', tab: 'power-data' },
  { href: '/hardware-list', label: 'Hardware List', tab: 'hardware-list' },
  { href: '/rack-drawing', label: 'Rack Drawing', tab: 'rack-drawing' },
  { href: '/signal-flow',   label: 'Signal Flow', tab: 'signal-flow' },
  { href: '/av-designer',   label: 'A/V Designer', tab: 'av-designer' },
  { href: '/pre-visual',   label: 'Pre-Visual', tab: 'pre-visual' },
];

export function GlobalHeader() {
  const pathname = usePathname();
  const { user, isAdmin, subscription, signOut } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const access = getAccessState(
    subscription ?? {
      tier: 'none',
      tierSource: 'none',
      subscriptionStatus: null,
      currentPeriodEnd: null,
      createdAt: null,
    },
    isAdmin,
  );
  const canSeeTools = !!user && access.state !== 'expired';

  const hiddenTabs = useHiddenTabsStore((s) => s.hiddenTabs);
  const isHidden = (tab: TabKey) => hiddenTabs.has(tab) && !isAdmin;

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-screen-2xl px-4 md:px-6 flex h-14 items-center gap-6">

        {/* Logo */}
        <Link href="/" className="flex items-center shrink-0 group">
          <Logo className="h-7 w-auto" />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1 flex-1">
          {user && canSeeTools && !isHidden('projects') && (
            <Link href="/projects">
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'h-8 px-3 text-sm rounded-lg transition-colors',
                  isActive('/projects')
                    ? 'bg-primary/12 text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                Projects
              </Button>
            </Link>
          )}
          {canSeeTools && navItems.filter((item) => !isHidden(item.tab)).map((item) => (
            <Link key={item.href} href={item.href}>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'h-8 px-3 text-sm rounded-lg transition-colors',
                  isActive(item.href)
                    ? 'bg-primary/12 text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                {item.label}
              </Button>
            </Link>
          ))}
        </nav>

        {/* Right side actions */}
        <div className="hidden md:flex items-center gap-2 ml-auto shrink-0">
          {user ? (
            <>
              {canSeeTools && !isHidden('my-products') && !isHidden('add-led') && (
                <>
                  <Link href="/my-products">
                    <Button variant="ghost" size="sm" className={cn(
                      'h-8 px-3 text-sm gap-1.5 rounded-lg transition-colors',
                      isActive('/my-products') ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}>
                      <Package className="h-3.5 w-3.5" />
                      My Products
                    </Button>
                  </Link>
                  <Link href="/add-led">
                    <Button size="sm" className="h-8 px-3 text-sm gap-1.5">
                      <Plus className="h-3.5 w-3.5" />
                      Add LED Product
                    </Button>
                  </Link>
                </>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="relative h-8 w-8 rounded-full p-0">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                        {getInitials(user.email)}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">My Account</p>
                      <p className="text-xs leading-none text-muted-foreground truncate">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push('/account')}>
                    <User className="mr-2 h-4 w-4" />
                    <span>My Account</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/receipts')}>
                    <Receipt className="mr-2 h-4 w-4" />
                    <span>Payment History</span>
                  </DropdownMenuItem>
                  {user?.email === 'rahulsamuel@gmail.com' && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        <span>Admin</span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent className="w-56">
                          {adminItems.map(({ href, label, icon: Icon }) => (
                            <DropdownMenuItem key={href} onClick={() => router.push(href)}>
                              <Icon className="mr-2 h-4 w-4" />
                              <span>{label}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link href="/pricing">
                <Button variant="ghost" size="sm" className={cn(
                  'h-8 px-3 text-sm rounded-lg transition-colors',
                  isActive('/pricing') ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}>
                  Pricing
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="ghost" size="sm" className="h-8 px-3 text-sm gap-1.5">
                  <User className="h-3.5 w-3.5" />
                  Login
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          className="md:hidden ml-auto p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          onClick={() => setMobileOpen(o => !o)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border/50 bg-background/95 backdrop-blur-md px-4 py-3 flex flex-col gap-1">
          {canSeeTools && navItems.filter((item) => !isHidden(item.tab)).map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)}>
              <div className={cn(
                'flex items-center px-3 py-2 rounded-lg text-sm transition-colors',
                isActive(item.href)
                  ? 'bg-primary/12 text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}>
                {item.label}
              </div>
            </Link>
          ))}
          <div className="border-t border-border/50 mt-2 pt-2 flex flex-col gap-1">
            {user ? (
              <>
                {canSeeTools && !isHidden('my-products') && (
                  <Link href="/my-products" onClick={() => setMobileOpen(false)}>
                    <div className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                      isActive('/my-products') ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}>
                      <Package className="h-3.5 w-3.5" />
                      My Products
                    </div>
                  </Link>
                )}
                {canSeeTools && !isHidden('add-led') && (
                  <Link href="/add-led" onClick={() => setMobileOpen(false)}>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                      <Plus className="h-3.5 w-3.5" />
                      Add LED Product
                    </div>
                  </Link>
                )}
                {user?.email === 'rahulsamuel@gmail.com' && adminItems.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={() => setMobileOpen(false)}>
                    <div className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                      isActive(href) ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}>
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </div>
                  </Link>
                ))}
                <Link href="/receipts" onClick={() => setMobileOpen(false)}>
                  <div className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                    isActive('/receipts') ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}>
                    <Receipt className="h-3.5 w-3.5" />
                    Payment History
                  </div>
                </Link>
                <button
                  onClick={() => { signOut(); setMobileOpen(false); }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors w-full text-left"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/pricing" onClick={() => setMobileOpen(false)}>
                  <div className={cn(
                    'flex items-center px-3 py-2 rounded-lg text-sm transition-colors',
                    isActive('/pricing') ? 'bg-primary/12 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}>
                    Pricing
                  </div>
                </Link>
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                    <User className="h-3.5 w-3.5" />
                    Login
                  </div>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
