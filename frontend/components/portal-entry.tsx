
"use client";

import { useEffect, useState } from "react";
import { ScanSearch, LoaderCircle } from "lucide-react";

import BrandPanel from "./brand-panel";
import AuthForm, { type User } from "./auth-form";
import Onboarding from "./onboarding";
import Portal from "./portal";

import {
  api,
  ApiError,
  getToken,
  clearToken,
} from "../lib/api";

export default function PortalEntry({ claimRequests = false }: { claimRequests?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function restoreSession() {
      try {
        if (getToken()) {
          const result = await api<{ user: User }>("/auth/me");
          setUser(result.user);
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) clearToken();
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  function logout() {
    clearToken();
    setUser(null);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6">
        <ScanSearch size={42} strokeWidth={1.2} />
        <LoaderCircle size={20} className="animate-spin" />
      </main>
    );
  }

  if (user?.profileCompleted) {
    return <Portal user={user} onLogout={logout} claimRequests={claimRequests} />;
  }

  return (
    <main className="auth-shell">
      <BrandPanel />

      <section className="form-panel">
        {!user ? (
          <AuthForm onSuccess={setUser} />
        ) : (
          <div className="w-full max-w-[440px]">
            <button onClick={logout} className="muted mb-8">
              ← Sign out
            </button>

            <Onboarding profile={user.profile} onComplete={setUser} />
          </div>
        )}
      </section>
    </main>
  );
}
