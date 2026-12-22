"use client";

import { library, ThemeProvider, type Theme } from "@openuidev/intelligent-ui-library";
import { Renderer } from "@openuidev/react-lang";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Ask from "./ask";
import styles from "./profile-page.module.css";
import { HERO, SECTIONS, STATS } from "./sections";

// Comparent design tokens, mapped to the library's theme keys.
const COMPARENT: Theme = {
  intelligentInk: "#212121",
  intelligentMuted: "#424242",
  intelligentFaint: "#424242",
  intelligentCanvas: "#ffffff",
  intelligentInfo: "#243a76",
  intelligentSuccess: "#00804b",
  intelligentBorder: "#0000001f",
  intelligentFocus: "#243a76",
  intelligentRadiusLg: "16px",
  intelligentChart1: "#fdedb5",
  intelligentChart2: "#b6dfe2",
  intelligentChart3: "#ffccbc",
  intelligentChart4: "#cacbe8",
  intelligentChart5: "#c1e7d2",
  intelligentChart6: "#f1beda",
};

const ON_NAVY: Theme = {
  ...COMPARENT,
  intelligentInk: "#ffffff",
  intelligentInkHover: "#e8ecf6",
  intelligentOnInk: "#243a76",
  intelligentMuted: "#ffffff",
  intelligentFaint: "#ffffff",
  intelligentCanvas: "#243a76",
  intelligentBorder: "#ffffff80",
  intelligentFocus: "#ffffff",
  textNeutralPrimary: "#ffffff",
  textNeutralSecondary: "#ffffff",
};

const NOT_CONNECTED: Record<string, string> = {
  "send-message": "Prototype: your message was not sent. No backend is connected yet.",
  save: "Prototype: saving isn't connected yet.",
  report: "Prototype: reporting isn't connected yet.",
  "all-reviews": "Prototype: the design includes 5 of the 11 reviews.",
  "write-review": "Prototype: writing a review isn't connected yet.",
};

const NAV = [{ id: "ask", nav: "Ask a question" }, ...SECTIONS.filter((s) => s.nav)];

export default function ProfilePage({ assets }: { assets: string }) {
  const [notice, setNotice] = useState("");
  const [active, setActive] = useState("ask");
  const contactFields = useRef<Record<string, unknown>>({});
  const suggested = useRef("");
  const [contactStart, setContactStart] = useState<Record<string, unknown>>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = (text: string) => {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 6000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // The last section whose top has passed the sticky nav is the current one.
  useEffect(() => {
    const update = () => {
      const passed = NAV.filter(
        (s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) <= 140,
      );
      setActive(passed.at(-1)?.id ?? "ask");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView();

  // Fills in the contact form's message, unless the owner has already written their own.
  const suggestMessage = (message: string) => {
    const current = String(contactFields.current.$message ?? "");
    if (current && current !== suggested.current) {
      notify("You've already written a message, so we left it as it is.");
    } else {
      suggested.current = message;
      contactFields.current = { ...contactFields.current, $message: message };
      setContactStart(contactFields.current);
    }
    goTo("contact");
  };

  const onAction = async (event: {
    type: string;
    humanFriendlyMessage?: string;
    params?: Record<string, unknown>;
  }) => {
    if (event.type === "open_url") {
      window.open(String(event.params?.url), "_blank", "noopener,noreferrer");
      return;
    }
    const name = event.humanFriendlyMessage ?? "";
    if (name === "contact") {
      goTo("contact");
    } else if (name === "share") {
      try {
        await navigator.clipboard.writeText(window.location.href);
        notify("Link copied.");
      } catch {
        notify("Couldn't copy the link. Copy it from the address bar.");
      }
    } else if (NOT_CONNECTED[name]) {
      notify(NOT_CONNECTED[name]);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.bar}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${assets}/comparent-logo.png`} alt="Comparent" width={168} height={36} />
          <nav aria-label="Main">
            {["Market Leaders", "Top 100", "Software", "Resources"].map((label) => (
              <a key={label} href="#">
                {label}
              </a>
            ))}
          </nav>
          <div className={styles.account}>
            <a href="#" className={styles.primary}>
              Get matched
            </a>
            <a href="#">List your company</a>
            <a href="#">Log in</a>
          </div>
        </div>
      </header>

      <main>
        <div className={styles.hero}>
          <div className={styles.wrap}>
            <ThemeProvider mode="light" lightTheme={ON_NAVY}>
              <Program source={HERO} assets={assets} onAction={onAction} />
            </ThemeProvider>
          </div>
        </div>

        <ThemeProvider mode="light" lightTheme={COMPARENT}>
          <div className={`${styles.wrap} ${styles.stats}`}>
            <Program source={STATS} assets={assets} onAction={onAction} />
          </div>
          <nav aria-label="On this page" className={styles.sections}>
            <div className={styles.wrap}>
              {NAV.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  aria-current={active === s.id ? "location" : undefined}
                >
                  {s.nav}
                </a>
              ))}
            </div>
          </nav>
          <div className={styles.wrap}>
            <section id="ask" className={styles.section}>
              <Ask onUseMessage={suggestMessage} onGoTo={goTo} />
            </section>
            {SECTIONS.map((s) => (
              <section key={s.id} id={s.id} className={styles.section}>
                <Program
                  source={s.program}
                  assets={assets}
                  onAction={onAction}
                  {...(s.id === "contact" && {
                    initialState: contactStart,
                    onStateUpdate: (state: Record<string, unknown>) => {
                      contactFields.current = state;
                    },
                  })}
                />
              </section>
            ))}
          </div>
        </ThemeProvider>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div className={styles.columns}>
            <div>
              <strong>comparent</strong>
              <p>Search and compare short-term rental managers across the United States.</p>
            </div>
            {FOOTER.map(([title, links]) => (
              <div key={title}>
                <strong>{title}</strong>
                {links.map((label) => (
                  <a key={label} href="#">
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </div>
          <p>© 2026 Comparent. All rights reserved.</p>
        </div>
      </footer>

      <div role="status" className={styles.notice} data-open={notice ? "" : undefined}>
        {notice}
      </div>
    </div>
  );
}

const FOOTER: [string, string[]][] = [
  ["Market Leaders", ["Winter 2026", "Spring 2025", "Summer 2024"]],
  ["The Comparent 100", ["List of 2026", "List of 2025"]],
  ["Support", ["Contact us", "Property manager search", "STR regulations"]],
  ["Top markets", ["Outer Banks", "Smoky Mountains", "Lake Tahoe", "Scottsdale"]],
];

function Program({
  source,
  assets,
  ...props
}: {
  source: string;
  assets: string;
} & Pick<
  React.ComponentProps<typeof Renderer>,
  "onAction" | "onStateUpdate" | "initialState"
>) {
  // The library's Image waits for a load event, which a server-rendered image can fire before React
  // attaches the handler. Remounting once after hydration makes it fire again.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const response = useMemo(() => source.replaceAll("{{assets}}", assets).trim(), [source, assets]);
  return (
    <Renderer
      key={hydrated ? "client" : "server"}
      response={response}
      library={library}
      {...props}
      onError={(errors) => {
        if (errors.length) console.error("[openui]", JSON.stringify(errors));
      }}
    />
  );
}
