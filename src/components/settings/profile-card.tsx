'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Eye, EyeOff, Loader2, Lock, Pencil, ShieldCheck, Trash2, Building2, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const AVATAR_BUCKET = 'avatars';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function getInitials(name: string | null, email: string): string {
  const source = name?.trim() || email.split('@')[0];
  const parts = source.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function passwordProblems(pw: string): string[] {
  const problems: string[] = [];
  if (pw.length < 8) problems.push('at least 8 characters');
  if (!/[A-Z]/.test(pw)) problems.push('an uppercase letter');
  if (!/[a-z]/.test(pw)) problems.push('a lowercase letter');
  if (!/[0-9]/.test(pw)) problems.push('a number');
  return problems;
}

export function ProfileCard() {
  const { user, isAdmin } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<{
    fullName: string | null;
    company: string | null;
    avatarUrl: string | null;
    memberSince: string | null;
  } | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Display-name/company editing
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Avatar upload
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Password change
  const [changingPassword, setChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('users')
          .select('full_name, company, avatar_url, created_at')
          .eq('id', user.id)
          .maybeSingle();
        if (fetchError) throw fetchError;
        if (cancelled) return;
        setProfile({
          fullName: (data?.full_name as string | null) ?? null,
          company: (data?.company as string | null) ?? null,
          avatarUrl: (data?.avatar_url as string | null) ?? null,
          memberSince: data?.created_at
            ? new Date(data.created_at as string).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
            : null,
        });
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const displayName = profile?.fullName?.trim() || user?.email.split('@')[0] || '';

  const startEditing = () => {
    if (!profile) return;
    setEditName(profile.fullName ?? '');
    setEditCompany(profile.company ?? '');
    setProfileError(null);
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!user) return;
    const name = editName.trim();
    if (!name) {
      setProfileError('Please enter your name.');
      return;
    }
    if (name.length > 100) {
      setProfileError('Name must be 100 characters or fewer.');
      return;
    }
    if (editCompany.trim().length > 100) {
      setProfileError('Company must be 100 characters or fewer.');
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      const { error } = await supabase
        .from('users')
        .update({ full_name: name, company: editCompany.trim() || null, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (error) throw error;
      setProfile(p => (p ? { ...p, fullName: name, company: editCompany.trim() || null } : p));
      setEditing(false);
    } catch {
      setProfileError('Could not save your details. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    if (!user) return;
    setAvatarError(null);
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image is too large. Please choose one under 2 MB.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
      const publicUrl = data.publicUrl;
      const { error: updateError } = await supabase
        .from('users')
        .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (updateError) throw updateError;
      setProfile(p => (p ? { ...p, avatarUrl: publicUrl } : p));
    } catch {
      setAvatarError('Could not upload the image. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const removeAvatar = async () => {
    if (!user || !profile?.avatarUrl) return;
    setUploadingAvatar(true);
    setAvatarError(null);
    try {
      try {
        const marker = `/${AVATAR_BUCKET}/`;
        const idx = profile.avatarUrl.indexOf(marker);
        if (idx !== -1) {
          const path = decodeURIComponent(profile.avatarUrl.slice(idx + marker.length));
          await supabase.storage.from(AVATAR_BUCKET).remove([path]);
        }
      } catch {
        // Storage cleanup is best-effort; the profile row is the source of truth.
      }
      const { error } = await supabase
        .from('users')
        .update({ avatar_url: null, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (error) throw error;
      setProfile(p => (p ? { ...p, avatarUrl: null } : p));
    } catch {
      setAvatarError('Could not remove the image. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const changePassword = async () => {
    if (!user) return;
    const problems = passwordProblems(newPassword);
    if (problems.length > 0) {
      setPasswordError(`Password needs ${problems.join(', ')}.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setPasswordSuccess(true);
      setChangingPassword(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPasswordError('Could not change the password. Please try again.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (!user) return null;

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Profile</h2>

      {/* Identity row */}
      <div className="mt-4 flex items-center gap-4">
        <div className="relative shrink-0">
          <Avatar className="h-16 w-16">
            {profile?.avatarUrl ? (
              <AvatarImage src={profile.avatarUrl} alt="Profile photo" />
            ) : null}
            <AvatarFallback className="bg-primary text-primary-foreground text-base font-semibold">
              {getInitials(profile?.fullName ?? null, user.email)}
            </AvatarFallback>
          </Avatar>
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_AVATAR_TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadAvatar(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            className="absolute -bottom-1 -right-1 rounded-full border bg-background p-1.5 text-muted-foreground shadow-sm transition-colors hover:text-foreground disabled:opacity-50"
            aria-label={profile?.avatarUrl ? 'Change profile photo' : 'Add profile photo'}
          >
            {uploadingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Your name"
                  maxLength={100}
                  className="h-9"
                  autoFocus
                />
                <Button size="sm" className="h-9 gap-1" onClick={saveProfile} disabled={savingProfile}>
                  {savingProfile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9"
                  onClick={() => { setEditing(false); setProfileError(null); }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                  placeholder="Company (optional)"
                  maxLength={100}
                  className="h-9"
                />
                {profile?.avatarUrl && (
                  <Button size="sm" variant="ghost" className="h-9 gap-1 text-destructive hover:text-destructive" onClick={removeAvatar}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove photo
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium truncate">{displayName}</p>
                {isAdmin && (
                  <Badge variant="secondary" className="gap-1">
                    <ShieldCheck className="h-3 w-3" />
                    Admin
                  </Badge>
                )}
                <button
                  type="button"
                  onClick={startEditing}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Edit profile details"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-sm text-muted-foreground truncate">{user.email}</p>
            </div>
          )}
          {profileError && <p className="mt-2 text-sm text-destructive">{profileError}</p>}
        </div>
      </div>

      {avatarError && <p className="mt-3 text-sm text-destructive">{avatarError}</p>}

      {/* Details grid */}
      {loadError ? (
        <p className="mt-4 text-sm text-muted-foreground">Some profile details could not be loaded.</p>
      ) : !profile ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      ) : !editing ? (
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          {profile.company?.trim() ? (
            <>
              <dt className="text-muted-foreground flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> Company</dt>
              <dd>{profile.company}</dd>
            </>
          ) : null}
          {profile.memberSince ? (
            <>
              <dt className="text-muted-foreground flex items-center gap-1.5"><UserIcon className="h-3.5 w-3.5" /> Member since</dt>
              <dd>{profile.memberSince}</dd>
            </>
          ) : null}
        </dl>
      ) : null}

      {/* Password change */}
      {changingPassword ? (
        <div className="mt-6 rounded-lg border border-border/60 bg-muted/30 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Lock className="h-4 w-4" />
              Change password
            </h3>
            <button
              type="button"
              onClick={() => { setChangingPassword(false); setPasswordError(null); }}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Cancel password change"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password" className="text-sm font-medium">New password</Label>
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="pr-10 h-9"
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
            {newPassword.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {[
                  { ok: newPassword.length >= 8, label: 'At least 8 characters' },
                  { ok: /[A-Z]/.test(newPassword), label: 'An uppercase letter' },
                  { ok: /[a-z]/.test(newPassword), label: 'A lowercase letter' },
                  { ok: /[0-9]/.test(newPassword), label: 'A number' },
                ].map(({ ok, label }) => (
                  <li key={label} className={`text-xs flex items-center gap-1.5 ${ok ? 'text-green-600' : 'text-muted-foreground'}`}>
                    <Check className="h-3 w-3" />
                    {label}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password" className="text-sm font-medium">Confirm new password</Label>
            <Input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="h-9"
            />
            {confirmPassword && confirmPassword !== newPassword && (
              <p className="text-xs text-destructive">Passwords do not match</p>
            )}
          </div>
          {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
          <Button size="sm" onClick={changePassword} disabled={savingPassword} className="gap-1.5">
            {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
            Update password
          </Button>
        </div>
      ) : (
        <div className="mt-6 flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setChangingPassword(true); setPasswordError(null); }}>
            <Lock className="h-3.5 w-3.5" />
            Change password
          </Button>
          {passwordSuccess && (
            <span className="text-sm text-green-600 flex items-center gap-1">
              <Check className="h-3.5 w-3.5" />
              Password updated
            </span>
          )}
        </div>
      )}
    </div>
  );
}
