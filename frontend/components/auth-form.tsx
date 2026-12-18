
"use client";

import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { api, saveToken } from "../lib/api";

export type User = {
  _id: string;
  email: string;
  sapId: string;
  role: "student" | "admin";
  profileCompleted: boolean;
  profile?: {
    name: string;
    department: string;
    semester: number;
    phone: string;
    secondaryEmail?: string;
    section?: string;
  };
};

type AuthResponse = {
  token: string;
  user: User;
};

export default function AuthForm({
  onSuccess,
}: {
  onSuccess: (user: User) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [sap, setSap] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const reducedMotion = useReducedMotion();
  const register = mode === "register";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);

    try {
      const result = await api<AuthResponse>(
        `/auth/${mode}`,
        {
          method: "POST",
          body: JSON.stringify({
            email: `${sap.trim()}@student.uol.edu.pk`,
            password,
          }),
        }
      );

      saveToken(result.token);

      toast.success(
        register ? "Account created" : "Welcome back"
      );

      onSuccess(result.user);

    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Authentication failed"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      key={mode}
      initial={reducedMotion ? false : { opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.45 }}
      className="form-container"
    >
      <p className="hero-label mb-7">
        UOL / Campus network
      </p>

      <h2 className="editorial text-5xl mb-4">
        {register
          ? "Your story starts here."
          : "Welcome back."}
      </h2>

      <p className="muted mb-10">
        {register
          ? "Join a community that brings lost things home."
          : "Reconnect with the things that matter."}
      </p>

      <form
        onSubmit={submit}
        noValidate
        className="space-y-6"
      >
        <div>
          <label htmlFor="sap" className="portal-label">
            University email
          </label>

          <div className="auth-email focus-within:border-[#bdb8ae]">
            <input
              id="sap"
              value={sap}
              onChange={(e) => setSap(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="Your SAP ID"
              inputMode="numeric"
              pattern="[0-9]{8}"
              minLength={8}
              maxLength={8}
              required
              autoComplete="username"
              className="w-full min-w-0 bg-transparent px-4 h-14 outline-none"
            />

            <span className="text-xs text-[#a49f96] pr-4 whitespace-nowrap">
              @student.uol.edu.pk
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="password" className="portal-label">
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              className="portal-input h-14 pr-12"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              autoComplete={
                register ? "new-password" : "current-password"
              }
              onChange={(e) => setPassword(e.target.value)}
            />

            <button
              type="button"
              aria-label="Toggle password visibility"
              className="absolute right-4 top-[18px] text-[#a49f96]"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword
                ? <EyeOff size={19} />
                : <Eye size={19} />}
            </button>
          </div>

          {register && (
            <p className="text-xs text-[#a49f96] mt-3 leading-5">
              At least 8 characters, including uppercase,
              lowercase, a number and a special character.
            </p>
          )}
        </div>

        <button
          className="ivory-button w-full h-14"
          disabled={loading}
          type="submit"
        >
          {loading ? (
            <LoaderCircle
              size={19}
              className="animate-spin"
            />
          ) : (
            <>
              {register ? "Create your account" : "Sign in"}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-[#a49f96] mt-8">
        {register
          ? "Already a member? "
          : "New to Refound? "}

        <button
          disabled={loading}
            className="auth-switch"
            type="button"
          onClick={() =>
            setMode(register ? "login" : "register")
          }
        >
          {register ? "Sign in" : "Create an account"}
        </button>
      </p>

      <div className="auth-security">
        <ShieldCheck size={15} />
        University accounts only
      </div>
    </motion.div>
  );
}
