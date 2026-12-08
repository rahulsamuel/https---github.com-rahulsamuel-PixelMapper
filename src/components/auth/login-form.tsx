'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Loader2, Mail, Lock, User, Building2, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getSafeNextPath } from '@/lib/safe-redirect';
import { getUserCloudProjectSummaries } from '@/lib/cloud-projects';
import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmail } from '@/lib/validation/disposable-email';
import { emailField, plainText } from '@/lib/validation/fields';
import { z } from 'zod';

const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, { message: 'Password is required.' }).max(256),
});

const signUpSchema = z
  .object({
    email: emailField,
    password: z
      .string()
      .min(8, { message: 'Password must be at least 8 characters.' })
      .max(72, { message: 'Password must be 72 characters or fewer.' }),
    confirmPassword: z.string(),
    fullName: plainText(100).refine(v => v.length > 0, { message: 'Please enter your full name.' }),
    company: plainText(100),
  })
  .refine(d => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function LoginForm() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [isLoading, setIsLoading] = useState(false);
  const [isPreparingWorkspace, setIsPreparingWorkspace] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');

  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    if (mode === 'signup') {
      const parsed = signUpSchema.safeParse({ email, password, confirmPassword, fullName, company });
      if (!parsed.success) {
        toast({ title: 'Check your details', description: parsed.error.issues[0]?.message, variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      if (await isDisposableEmail(parsed.data.email)) {
        toast({ title: 'Use a permanent email', description: DISPOSABLE_EMAIL_MESSAGE, variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      const { error, needsVerification } = await signUp(parsed.data.email, parsed.data.password, parsed.data.fullName, parsed.data.company);
      if (error) {
        toast({ title: 'Sign up failed', description: error, variant: 'destructive' });
      } else if (needsVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
      } else {
        toast({ title: 'Account created!', description: 'Welcome to MapMyLED. You are now signed in.' });
      }
    } else {
      const parsed = signInSchema.safeParse({ email, password });
      if (!parsed.success) {
        toast({ title: 'Check your details', description: parsed.error.issues[0]?.message, variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      const result = await signIn(parsed.data.email, parsed.data.password);
      if (result.error) {
        toast({ title: 'Login failed', description: result.error, variant: 'destructive' });
      } else if (result.needsVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
      } else {
        setIsPreparingWorkspace(true);
        const minDelay = new Promise<void>((resolve) => setTimeout(resolve, 2000));
        await getUserCloudProjectSummaries(result.userId!);
        await minDelay;
        router.push(getSafeNextPath(window.location.search) ?? '/projects');
      }
    }

    setIsLoading(false);
  };

  const toggle = () => {
    setMode(m => m === 'login' ? 'signup' : 'login');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <>
      {isPreparingWorkspace && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/95">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Preparing your workspace...</p>
        </div>
      )}
    <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm p-8 shadow-xl shadow-black/10 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {mode === 'login'
            ? 'Sign in to access your projects and saved configurations.'
            : 'Join MapMyLED and start designing professional LED layouts.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Sign-up only fields */}
        {mode === 'signup' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Jane Smith"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    disabled={isLoading}
                    className="pl-9 h-10"
                    autoComplete="name"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company" className="text-sm font-medium">
                  Company <span className="text-muted-foreground/60 font-normal">(optional)</span>
                </Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="company"
                    type="text"
                    placeholder="Acme Productions"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                    disabled={isLoading}
                    className="pl-9 h-10"
                    autoComplete="organization"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-sm font-medium">Email <span className="text-destructive">*</span></Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={isLoading}
              className="pl-9 h-10"
              autoComplete="email"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm font-medium">
            Password <span className="text-destructive">*</span>
            {mode === 'signup' && <span className="text-muted-foreground/60 font-normal ml-1">(min 8 chars)</span>}
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={isLoading}
              className="pl-9 pr-10 h-10"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {mode === 'login' && (
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs text-primary hover:underline transition-colors">
              Forgot password?
            </Link>
          </div>
        )}

        {/* Confirm password (sign-up only) */}
        {mode === 'signup' && (
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword" className="text-sm font-medium">Confirm Password <span className="text-destructive">*</span></Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                placeholder="••••••••"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                className={cn(
                  'pl-9 pr-10 h-10',
                  confirmPassword && confirmPassword !== password && 'border-destructive focus-visible:ring-destructive'
                )}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                tabIndex={-1}
              >
                {showConfirm ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {confirmPassword && confirmPassword !== password && (
              <p className="text-xs text-destructive">Passwords do not match</p>
            )}
          </div>
        )}

        <Button
          type="submit"
          className="w-full h-10 font-semibold gap-2 group mt-2"
          disabled={isLoading}
        >
          {isLoading ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> {mode === 'login' ? 'Signing in…' : 'Creating account…'}</>
          ) : (
            <>{mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></>
          )}
        </Button>
      </form>

      {/* Toggle mode */}
      <div className="text-center">
        <span className="text-sm text-muted-foreground">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
        </span>
        <button
          type="button"
          onClick={toggle}
          className="text-sm text-primary hover:underline font-medium transition-colors"
          disabled={isLoading}
        >
          {mode === 'login' ? 'Sign Up' : 'Sign In'}
        </button>
      </div>
    </div>
    </>
  );
}
