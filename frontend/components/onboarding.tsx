"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import type { User } from "./auth-form";

const mobilePattern = /^(?:03[0-9]{9}|\+923[0-9]{9})$/;
const gmailPattern = /^(?=[^@]{1,64}@)[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/;
type ContactField = "phone" | "secondaryEmail";

export default function Onboarding({ profile, onComplete }: {
  profile?: User["profile"];
  onComplete: (user: User) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(profile ? 2 : 1);
  const [invalidContact, setInvalidContact] = useState<ContactField | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;

    if (step === 1) {
      for (const name of ["name", "department", "semester", "section"]) {
        const field = form.elements.namedItem(name);
        if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement) && !field.reportValidity()) return;
      }
      setStep(2);
      return;
    }
    if (loading) return;

    const data = new FormData(form);
    const phone = String(data.get("phone") ?? "").replace(/[\s-]/g, "");
    const secondaryEmail = String(data.get("secondaryEmail") ?? "").trim().toLowerCase();
    const invalid = !mobilePattern.test(phone) ? "phone" : !gmailPattern.test(secondaryEmail) ? "secondaryEmail" : null;
    setInvalidContact(invalid);
    if (invalid) {
      const field = form.elements.namedItem(invalid);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }

    setLoading(true);
    try {
      const result = await api<{ user: User }>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: data.get("name"),
          department: data.get("department"),
          semester: Number(data.get("semester")),
          section: data.get("section"),
          phone,
          secondaryEmail,
        }),
      });
      toast.success("Your profile is ready");
      onComplete(result.user);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save your profile");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="form-container">
      <p className="hero-label mb-6">Profile setup · Step {step} of 2</p>
      <h2 className="editorial text-5xl mb-4">{step === 1 ? "Campus details." : "Contact details."}</h2>
      <p className="muted mb-8">
        {step === 1 ? "Enter your name, department and semester." : "Add your mobile number and a secondary Gmail address."}
      </p>
      <form className="space-y-5" noValidate onSubmit={submit}>
        <div className="space-y-5" hidden={step !== 1}>
          <div>
            <label className="portal-label" htmlFor="profile-name">Full name</label>
            <input id="profile-name" name="name" className="portal-input" autoComplete="name" required
              minLength={3} maxLength={80} defaultValue={profile?.name} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="portal-label" htmlFor="profile-department">Department</label>
              <input id="profile-department" name="department" className="portal-input" required
                minLength={2} maxLength={100} placeholder="e.g. Computer Science" defaultValue={profile?.department} />
            </div>
            <div>
              <label className="portal-label" htmlFor="profile-semester">Semester</label>
              <select id="profile-semester" name="semester" className="portal-input" required defaultValue={profile?.semester ?? ""}>
                <option value="" disabled>Select</option>
                {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="portal-label" htmlFor="profile-section">Section</label>
            <input id="profile-section" name="section" className="portal-input" maxLength={10}
              placeholder="Optional" defaultValue={profile?.section} />
          </div>
        </div>
        <div className="space-y-5" hidden={step !== 2}>
          <div>
            <label className="portal-label" htmlFor="profile-phone">Pakistani mobile number</label>
            <input id="profile-phone" name="phone" className="portal-input" type="tel" autoComplete="tel"
              required maxLength={24} placeholder="03001234567" defaultValue={profile?.phone}
              aria-invalid={invalidContact === "phone"} aria-describedby="profile-phone-help"
              onChange={() => setInvalidContact(null)} />
            <p id="profile-phone-help" role={invalidContact === "phone" ? "alert" : undefined}
              className={`mt-2 text-sm ${invalidContact === "phone" ? "text-[#f0b49b]" : "muted"}`}>
              Use 11 digits starting with 03, or an international number like +923001234567.
            </p>
          </div>
          <div>
            <label className="portal-label" htmlFor="profile-secondary-email">Secondary Gmail address</label>
            <input id="profile-secondary-email" name="secondaryEmail" className="portal-input" type="email"
              autoComplete="email" required maxLength={74} placeholder="you@gmail.com" defaultValue={profile?.secondaryEmail}
              aria-invalid={invalidContact === "secondaryEmail"}
              aria-describedby={invalidContact === "secondaryEmail" ? "profile-secondary-email-error" : undefined}
              onChange={() => setInvalidContact(null)} />
            {invalidContact === "secondaryEmail" && (
              <p id="profile-secondary-email-error" role="alert" className="mt-2 text-sm text-[#f0b49b]">
                Enter a valid Gmail address ending in @gmail.com.
              </p>
            )}
          </div>
        </div>
        {step === 2 && (
          <button type="button" className="glass-button" disabled={loading}
            onClick={() => { setInvalidContact(null); setStep(1); }}>Back</button>
        )}
        <button className="ivory-button w-full h-14" type="submit" disabled={loading}>
          {loading ? <LoaderCircle size={19} className="animate-spin" /> : <>{step === 1 ? "Continue" : "Save profile"} <ArrowRight size={18} /></>}
        </button>
      </form>
    </div>
  );
}
