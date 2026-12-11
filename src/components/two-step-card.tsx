"use client";

import { T } from "@/components/i18n/lang-provider";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Confirm } from "@/components/ui/confirm";
import { CopyField } from "@/components/ui/copy-field";
import { buttonClasses } from "@/components/ui/button";
import { qrPath } from "@/lib/payment-qr";
import { confirmTwoStep, startTwoStep, turnOffTwoStep } from "@/modules/auth/two-step-actions";

type Setup = { factorId: string; uri: string; secret: string };

/** Turn 2-step login on (link an authenticator app) or off. */
export function TwoStepCard({ enabled, preview }: { enabled: boolean; preview?: Setup }) {
  const [setup, setSetup] = useState<Setup | null>(preview ?? null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (enabled) {
    return (
      <div className="space-y-3">
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
          <Icon name="shield" className="h-4 w-4" /> <T>On. Signing in asks for a code from your app.</T>
        </p>
        <Confirm label="Turn off 2-step login">
          <ActionForm action={turnOffTwoStep} className="space-y-3">
            <p className="text-sm text-ink-soft"><T>Your password alone will be enough to sign in again.</T></p>
            <SubmitButton variant="danger" size="sm" pendingLabel="Turning off…"><T>Turn off</T></SubmitButton>
          </ActionForm>
        </Confirm>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setNote(null);
              const res = await startTwoStep();
              if (res.ok) setSetup(res);
              else setNote(res.message);
            })
          }
          className={buttonClasses("primary")}
        >
          <Icon name="lock" className="h-4 w-4" />
          {pending ? "Starting…" : "Turn on 2-step login"}
        </button>
        {note ? <p role="status" className="text-sm text-ink-soft">{note}</p> : null}
      </div>
    );
  }

  const { size, d } = qrPath(setup.uri);
  return (
    <div className="space-y-5">
      <ol className="space-y-5 text-sm">
        <li>
          <p className="font-medium">1. Get an authenticator app</p>
          <p className="mt-1 text-ink-soft"><T>Google Authenticator, Microsoft Authenticator or 2FAS: all free in your app store.</T></p>
        </li>
        <li>
          <p className="font-medium">2. Add Meridian to it</p>
          <p className="mt-1 text-ink-soft"><T>On this phone, tap the button. On a computer, scan the code with your phone.</T></p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <a href={setup.uri} className={buttonClasses("secondary", "sm")}>
              <Icon name="smartphone" className="h-4 w-4" /> <T>Add to authenticator app</T>
            </a>
            <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code to scan with your authenticator app" shapeRendering="crispEdges" className="hidden h-36 w-36 rounded-lg bg-white sm:block">
              <path d={d} fill="#000" />
            </svg>
          </div>
          <div className="mt-3">
            <CopyField label="Or type this key into the app" value={setup.secret} />
          </div>
          <p className="mt-2 text-xs text-ink-soft"><T>Keep this key somewhere safe: it puts the codes on a new phone if you lose this one.</T></p>
        </li>
        <li>
          <p className="font-medium">3. Type the code it shows</p>
        </li>
      </ol>
      <ActionForm action={confirmTwoStep}>
        <input type="hidden" name="factorId" value={setup.factorId} />
        <TextField name="code" label="Code from the app" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="123456" required />
        <SubmitButton pendingLabel="Checking…"><T>Turn on</T></SubmitButton>
      </ActionForm>
    </div>
  );
}
