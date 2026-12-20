"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "@phosphor-icons/react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
          theme?: "light" | "dark" | "auto";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const DEV_TEST_SITE_KEY = "1x00000000000000000000AA";

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  resetSignal?: number;
}

export function TurnstileWidget({ onVerify, resetSignal = 0 }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const configuredKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const isLocalDevFallback =
    !configuredKey && process.env.NODE_ENV !== "production";
  const siteKey = configuredKey || (isLocalDevFallback ? DEV_TEST_SITE_KEY : "");

  const [devChecked, setDevChecked] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    if (!siteKey) return;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token) => onVerifyRef.current(token),
        "expired-callback": () => onVerifyRef.current(""),
        "error-callback": () => {
          onVerifyRef.current("");
          if (isLocalDevFallback) setScriptFailed(true);
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );
      if (existing) {
        existing.addEventListener("load", renderWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        script.onerror = () => {
          if (isLocalDevFallback) setScriptFailed(true);
        };
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, isLocalDevFallback]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore
      }
      onVerifyRef.current("");
      setDevChecked(false);
    }
  }, [resetSignal]);

  if (!siteKey) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        Verifikasi keamanan Turnstile belum dikonfigurasi oleh admin situs.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="min-h-[66px]" />
      {isLocalDevFallback && scriptFailed ? (
        <label className="flex min-h-[44px] items-center gap-3 rounded-lg border border-[#B7DFC8] bg-[#E8F3EE] px-3.5 py-2.5 text-sm font-medium text-[#0F5132]">
          <input
            type="checkbox"
            checked={devChecked}
            onChange={(e) => {
              const checked = e.target.checked;
              setDevChecked(checked);
              onVerify(checked ? "dev-bypass-turnstile" : "");
            }}
            className="h-5 w-5 accent-[#0F5132]"
          />
          <ShieldCheck size={18} aria-hidden="true" />
          <span>Mode Pengembangan Lokal: Verifikasi anti-bot aktif</span>
        </label>
      ) : null}
    </div>
  );
}

