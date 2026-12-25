"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type SubmitEvent } from "react";
import { api, ApiError, type CodeSent } from "@/lib/api";
import { isPhone, normalPhone, phoneNumber } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import { Logo } from "@/components/bits";
import { homeOf } from "@/components/shell/nav";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/states";
import { DemoPeople } from "../demo/demo-people";
import { CONSENT_VERSION } from "../profile/consent-text";

export function SignIn() {
  const [sent, setSent] = useState<{ phone: string; code: CodeSent } | null>(null);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="flex flex-col justify-between gap-6 overflow-hidden bg-blue px-6 pt-6 pb-8 text-white lg:px-14 lg:py-12">
        <Logo light />
        <Bubbles />
        <div className="max-w-md">
          <p className="text-3xl leading-tight font-bold tracking-tight lg:text-[44px]">Post today&apos;s progress in a minute</p>
          <p className="mt-2 text-lg text-[#e3e8ff]">No status calls.</p>
        </div>
      </div>
      <main className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          {sent ? <CodeForm phone={sent.phone} sent={sent.code} onResent={(code) => setSent({ ...sent, code })} onBack={() => setSent(null)} /> : <PhoneForm onSent={(phone, code) => setSent({ phone, code })} />}
          <DemoPeople />
        </div>
      </main>
    </div>
  );
}

function PhoneForm({ onSent }: { onSent: (phone: string, code: CodeSent) => void }) {
  const [typed, setTyped] = useState("");
  const [tried, setTried] = useState(false);
  const phone = normalPhone(typed);
  const send = useAction(() => api.auth.sendCode(phone), { quiet: true, onDone: (code) => onSent(phone, code) });
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (isPhone(phone)) send.mutate();
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <h1 className="text-3xl">Sign in</h1>
      <TextField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" autoFocus placeholder="+91 98765 43210" value={typed} onChange={(event) => setTyped(event.target.value)}
        error={tried && !isPhone(phone) ? "Enter your mobile number, such as +91 98765 43210" : undefined} />
      <FormError error={send.error} />
      <Button type="submit" busy={send.isPending}>Send code</Button>
      <p className="text-[15px] text-muted">Use the number your manager or admin added. We&apos;ll text you a one-time code.</p>
    </form>
  );
}

function CodeForm({ phone, sent, onResent, onBack }: { phone: string; sent: CodeSent; onResent: (code: CodeSent) => void; onBack: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(sent.resendAfterSeconds);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const signIn = useAction(async (typed: string) => {
    const { person } = await api.auth.signIn(sent.challengeId, typed);
    return { role: person.role, askLocation: await mustAskLocation() };
  }, { quiet: true, onDone: ({ role, askLocation }) => router.replace(askLocation ? "/location-consent" : homeOf(role)) });
  const again = useAction(() => api.auth.sendCode(phone), { done: "New code sent", onDone: (next) => { onResent(next); setCode(""); setWait(next.resendAfterSeconds); signIn.reset(); } });
  const wrong = signIn.error instanceof ApiError && signIn.error.code === "WRONG_CODE";

  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (code.length === 6) signIn.mutate(code); }} className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="-ml-2 inline-flex min-h-11 items-center gap-2 self-start rounded-control px-2 font-semibold text-blue hover:bg-blue-tint"><ArrowLeft aria-hidden className="size-5" />Change number</button>
      <div><h1 className="text-3xl">Enter the code</h1><p className="mt-1.5 text-muted">If {phoneNumber(phone)} was added to Daily Updates, a text with 6 digits is on its way.</p></div>
      <TextField label="Code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} className="text-2xl font-semibold tracking-[0.4em]"
        onChange={(event) => { const typed = event.target.value.replace(/\D/g, ""); setCode(typed); signIn.reset(); if (typed.length === 6) signIn.mutate(typed); }}
        error={wrong ? "This code is wrong or has expired" : undefined} hint="Demo: the code is 123456." />
      {!wrong && <FormError error={signIn.error} />}
      <Button type="submit" busy={signIn.isPending} disabled={code.length < 6}>Sign in</Button>
      <Button look="quiet" busy={again.isPending} disabled={wait > 0} onClick={() => again.mutate()}>{wait > 0 ? `Send a new code in ${wait} s` : "Send a new code"}</Button>
    </form>
  );
}

/** Everyone who reports to someone is asked once, and again when the text changes. */
async function mustAskLocation(): Promise<boolean> {
  const { consent, consentTextVersion, manager } = await api.location.me();
  return manager !== null && (consent === null || (consent === "ALLOWED" && consentTextVersion !== CONSENT_VERSION));
}

function Bubbles() {
  return (
    <svg aria-hidden viewBox="-34 24 440 256" className="w-full max-w-[34rem] max-lg:max-h-52 lg:-ml-6">
      <path d="M-30 66a34 34 0 0 1 34-34h196a34 34 0 0 1 34 34v70a34 34 0 0 1-34 34H72l-40 36v-36H4a34 34 0 0 1-34-34z" fill="#4C69EE" />
      <path d="M130 134a36 36 0 0 1 36-36h190a36 36 0 0 1 36 36v88a36 36 0 0 1-36 36h-20v22l-26-22H166a36 36 0 0 1-36-36z" fill="#FFFFFF" />
      <circle cx="182" cy="150" r="22" fill="#0A6252" />
      <path d="M172 150l7 7 13-14" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="216" y="138" width="138" height="10" rx="5" fill="#1B1D2A" /><rect x="216" y="156" width="92" height="8" rx="4" fill="#C5C9DA" />
      <circle cx="182" cy="208" r="22" fill="#FF6B3D" /><rect x="172" y="204" width="20" height="8" rx="2" fill="#FFFFFF" />
      <rect x="216" y="196" width="112" height="10" rx="5" fill="#1B1D2A" /><rect x="216" y="214" width="128" height="8" rx="4" fill="#C5C9DA" />
      <rect x="28" y="76" width="112" height="10" rx="5" fill="#FFFFFF" /><rect x="28" y="98" width="74" height="8" rx="4" fill="#B9C5FF" />
    </svg>
  );
}
