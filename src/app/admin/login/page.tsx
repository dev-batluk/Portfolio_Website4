'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Flame, KeyRound, Lock, Sparkles } from 'lucide-react';
import { EmberField } from '@/components/ui/EmberField';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fillDemo = () => {
    setEmail('admin@smola.banya');
    setPassword('Smola2026!');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message || 'Неверный логин или пароль.');
        return;
      }
      router.replace('/admin');
      router.refresh();
    } catch {
      setError('Ошибка сети. Попробуйте снова.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-obsidian px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(52% 45% at 50% 24%, rgba(222, 122, 53, 0.16) 0%, transparent 100%)',
        }}
      />
      <EmberField density="subtle" />

      <div className="liquid-glass relative z-10 w-full max-w-md rounded-[22px] p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-amber/35 bg-amber/15 text-amber-bright">
              <Flame className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <div>
              <p className="font-display text-sm font-bold tracking-widest text-ink uppercase">
                СМОЛА
              </p>
              <p className="text-xs text-ink-muted">Управление усадьбой</p>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 bg-obsidian/55 text-ink-dim">
            <Lock className="h-3.5 w-3.5" />
          </span>
        </div>

        <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">Вход для администратора</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          Управление заявками, шахматкой расписания, тарифами и галереей.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs text-ink-muted">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@smola.banya"
              className="min-h-[48px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-4 text-sm text-ink placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs text-ink-muted">
              Пароль
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[48px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-4 text-sm text-ink placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-terracotta">
              {error}
            </p>
          )}

          <MagneticButton
            type="submit"
            variant="primary"
            sheen
            disabled={loading}
            className="min-h-[50px] w-full rounded-full px-6 text-sm disabled:opacity-50"
          >
            <span>{loading ? 'Входим...' : 'Войти в панель'}</span>
            {!loading && <FlyoutArrow className="h-4 w-4" strokeWidth={2} />}
          </MagneticButton>
        </form>

        {/* Demo credentials hint block */}
        <div className="cedar-inset mt-6 space-y-3 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-bright">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Демо-доступ</span>
          </div>
          <div className="space-y-1 text-xs text-ink-muted">
            <p>
              Логин: <span className="font-mono text-ink">admin@smola.banya</span>
            </p>
            <p>
              Пароль: <span className="font-mono text-ink">Smola2026!</span>
            </p>
          </div>
          <button
            type="button"
            onClick={fillDemo}
            className="liquid-glass-subtle inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-amber/35 px-4 text-xs font-medium text-amber-bright transition hover:bg-amber/15 active:scale-[0.98]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Заполнить демо-доступ
          </button>
        </div>
      </div>
    </div>
  );
}
