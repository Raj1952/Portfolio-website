import { useEffect, useRef } from "react";

type CursorVariant = "arrow" | "hand" | "external" | "spinner" | "text";

const CORAL = "#E85D2A";

/**
 * Complete 5-state sketched coral-orange cursor system (`Just Me Again Down Here`, SIL OFL):
 * 1. `arrow`    — default white-filled rounded coral-outlined arrow (`↖`)
 * 2. `hand`     — compact upright white-filled pointing hand + petite outlined label
 * 3. `external` — sketched north-east arrow (`↗`) + petite label (`View website`, `Open code`)
 * 4. `spinner`  — gently rotating 8-ray coral starburst (`✳`) + petite label (`May sleep ~20s`)
 * 5. `text`     — slender coral sketched I-beam (`I`) over readable paragraphs, headings & lists
 */
export function ContextualCursor() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const iconWrapRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<SVGSVGElement | null>(null);
  const handRef = useRef<SVGSVGElement | null>(null);
  const extRef = useRef<SVGSVGElement | null>(null);
  const spinRef = useRef<SVGSVGElement | null>(null);
  const textRef = useRef<SVGSVGElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const iconWrap = iconWrapRef.current;
    const arrowEl = arrowRef.current;
    const handEl = handRef.current;
    const extEl = extRef.current;
    const spinEl = spinRef.current;
    const textEl = textRef.current;
    const labelEl = labelRef.current;
    if (
      !root ||
      !iconWrap ||
      !arrowEl ||
      !handEl ||
      !extEl ||
      !spinEl ||
      !textEl ||
      !labelEl
    ) {
      return;
    }

    const finePointer =
      window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;
    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (!finePointer || reduce) return;

    void document.fonts.load('400 1.42rem "Just Me Again Down Here"').catch(() => {})
    document.documentElement.classList.add("has-hand-cursor");

    let raf = 0;
    let tx = -200;
    let ty = -200;
    let x = -200;
    let y = -200;
    let initialized = false;
    let insideWindow = false;
    let currentVariant: CursorVariant = "arrow";
    let currentLabel = "";
    let currentHidden = true;

    const showIcon = (variant: CursorVariant) => {
      arrowEl.style.display = variant === "arrow" ? "block" : "none";
      handEl.style.display = variant === "hand" ? "block" : "none";
      extEl.style.display = variant === "external" ? "block" : "none";
      spinEl.style.display = variant === "spinner" ? "block" : "none";
      textEl.style.display = variant === "text" ? "block" : "none";
    };

    const setCursorState = (
      variant: CursorVariant,
      text: string,
      hidden: boolean
    ) => {
      if (hidden !== currentHidden) {
        currentHidden = hidden;
        root.style.opacity = hidden ? "0" : "1";
      }
      if (variant !== currentVariant) {
        currentVariant = variant;
        showIcon(variant);
      }
      if (text !== currentLabel) {
        currentLabel = text;
        labelEl.textContent = text;
        labelEl.style.display = text ? "inline-block" : "none";
      }
    };

    showIcon("arrow");

    const hasDirectText = (el: Element): boolean => {
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
          return true;
        }
      }
      return false;
    };

    const inspectElement = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        setCursorState("arrow", "", !insideWindow);
        return;
      }

      // Show sketched coral I-beam over editable inputs/textareas too (no double cursor)
      if (target.closest("input, textarea, select, [contenteditable='true']")) {
        setCursorState("text", "", !insideWindow);
        return;
      }

      // Priority 1: interactive clickable links / buttons WITH explicit data-cursor label
      const interactive = target.closest(
        "a, button, summary, [role='tab'], [role='button']"
      ) as HTMLElement | null;
      if (interactive) {
        const label = interactive.getAttribute("data-cursor") ?? "";
        if (label && !interactive.closest("[data-cursor-none]")) {
          const iconAttr = interactive.getAttribute(
            "data-cursor-icon"
          ) as CursorVariant | null;
          let variant: CursorVariant = iconAttr ?? "hand";
          if (!iconAttr) {
            if (interactive.tagName === "A") {
              const href = interactive.getAttribute("href") ?? "";
              if (/^https?:/.test(href)) {
                variant = href.includes("streamlit.app") ? "spinner" : "external";
              }
            }
            if (/coming soon|sleep/i.test(label)) variant = "spinner";
            else if (/open |view website|live/i.test(label)) variant = "external";
          }
          setCursorState(variant, label, !insideWindow);
          return;
        }
        // Plain interactive link/button -> upright pointing hand alone
        setCursorState("hand", "", !insideWindow);
        return;
      }

      // Priority 2: readable prose / headings -> sketched coral I-beam!
      const proseTag = target.closest("p, h1, h2, h3, h4, li, blockquote, figcaption");
      if (proseTag && hasDirectText(target)) {
        setCursorState("text", "", !insideWindow);
        return;
      }

      // Priority 3: tagged interactive canvas/card regions (`[data-cursor]`)
      const tagged = target.closest("[data-cursor]") as HTMLElement | null;
      if (tagged && !target.closest("[data-cursor-none]")) {
        const label = tagged.getAttribute("data-cursor") ?? "";
        const iconAttr = tagged.getAttribute(
          "data-cursor-icon"
        ) as CursorVariant | null;
        let variant: CursorVariant = iconAttr ?? "hand";
        if (!iconAttr) {
          if (/coming soon|sleep/i.test(label)) variant = "spinner";
          else if (/open |view website|live/i.test(label)) variant = "external";
        }
        setCursorState(variant, label, !insideWindow);
        return;
      }

      // Default idle everywhere -> white-filled coral-outlined rounded arrow
      setCursorState("arrow", "", !insideWindow);
    };

    const onMove = (e: PointerEvent) => {
      insideWindow = true;
      tx = e.clientX;
      ty = e.clientY;
      if (!initialized) {
        initialized = true;
        x = tx;
        y = ty;
      }
      inspectElement(e.target);
      if(!raf) raf=requestAnimationFrame(tick);
    };

    const onDown = () => {
      if (!currentHidden) {
        iconWrap.style.transform =
          currentVariant === "text" ? "scaleY(0.92)" : "scale(0.88)";
      }
    };
    const onUp = () => {
      if (!currentHidden) {
        iconWrap.style.transform = "scale(1)";
      }
    };
    const onLeave = () => {
      insideWindow = false;
      setCursorState("arrow", "", true);
    };
    const onScroll = () => {
      if (!insideWindow || !initialized) return;
      const under = document.elementFromPoint(tx, ty);
      inspectElement(under);
      if(!raf) raf=requestAnimationFrame(tick);
    };

    const tick = () => {
      x += (tx - x) * 0.56;
      y += (ty - y) * 0.56;

      // Exact hotspot offset per cursor silhouette
      let ox = -3;
      let oy = -3;
      if (currentVariant === "hand") {
        ox = -8;
        oy = -3;
      } else if (currentVariant === "text") {
        ox = -7;
        oy = -10;
      } else if (currentVariant === "external" || currentVariant === "spinner") {
        ox = -9;
        oy = -9;
      }
      root.style.transform = `translate3d(${(x + ox).toFixed(1)}px, ${(y + oy).toFixed(1)}px, 0)`;
      raf = Math.abs(tx-x)+Math.abs(ty-y)>.1 ? requestAnimationFrame(tick) : 0;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    raf = requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove("has-hand-cursor");
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="sketch-pointer"
      style={{
        opacity: 0,
        transform: "translate3d(-200px, -200px, 0)",
        transition: "opacity 100ms var(--ease-out)",
        willChange: "transform, opacity",
      }}
    >
      <div
        ref={iconWrapRef}
        className="shrink-0"
        style={{
          transformOrigin: "center center",
          transition: "transform 110ms var(--ease-out)",
          filter:
            "drop-shadow(0 0 1.4px rgba(255,255,255,0.95)) drop-shadow(0 1px 1.6px rgba(0,0,0,0.14))",
        }}
      >
        {/* 1. Default idle rounded coral arrow */}
        <svg
          ref={arrowRef}
          width="19"
          height="21"
          viewBox="0 0 22 24"
          fill="none"
          style={{ display: "block" }}
        >
          <path
            d="M4.2 3.2L17.4 12.1c.7.48.52 1.56-.3 1.78l-5.35 1.4-2.5 5.05c-.36.73-1.45.64-1.69-.14L3.1 4.4c-.26-.88.43-1.69 1.1-1.2Z"
            fill="#FFFFFF"
            stroke={CORAL}
            strokeWidth="2.1"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>

        {/* 2. Compact upright chubby pointing hand — zero tilt, pointing straight up */}
        <svg
          ref={handRef}
          width="20"
          height="22"
          viewBox="0 0 22 24"
          fill="none"
          style={{ display: "none" }}
        >
          <path
            d="M8.6 10.6V4.3c0-1 .76-1.7 1.7-1.7s1.7.7 1.7 1.7v5.5c.3-.42.84-.66 1.42-.6.62.06 1.14.44 1.34.98.3-.36.8-.52 1.32-.44.62.1 1.1.54 1.28 1.1.28-.24.7-.34 1.14-.24.74.16 1.28.82 1.28 1.66v3.05c0 3.35-2.32 5.65-5.85 5.65h-2.1c-2.65 0-4.45-1.4-5.45-3.45l-1.55-3.1c-.42-.85-.16-1.85.56-2.25.68-.38 1.52-.12 1.98.58l.73 1.1"
            fill="#FFFFFF"
            stroke={CORAL}
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* 3. Sketched north-east arrow (View website / Open code) */}
        <svg
          ref={extRef}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          style={{ display: "none" }}
        >
          <path
            d="M6.5 17.5L17.5 6.5M9.2 6.2H17.6V14.6"
            stroke="#FFFFFF"
            strokeWidth="5.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 17.5L17.5 6.5M9.2 6.2H17.6V14.6"
            stroke={CORAL}
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* 4. Rotating 8-ray coral starburst (Coming soon / May sleep ~20s) */}
        <svg
          ref={spinRef}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          className="cursor-spin"
          style={{ display: "none" }}
        >
          <g stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round">
            <path d="M12 2.8v3.6M12 17.6v3.6M2.8 12h3.6M17.6 12h3.6M5.5 5.5l2.55 2.55M15.95 15.95l2.55 2.55M18.5 5.5l-2.55 2.55M8.05 15.95L5.5 18.5" />
          </g>
          <g stroke={CORAL} strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 2.8v3.6M12 17.6v3.6M2.8 12h3.6M17.6 12h3.6M5.5 5.5l2.55 2.55M15.95 15.95l2.55 2.55M18.5 5.5l-2.55 2.55M8.05 15.95L5.5 18.5" />
          </g>
        </svg>

        {/* 5. Slender sketched coral I-beam text cursor */}
        <svg
          ref={textRef}
          width="14"
          height="20"
          viewBox="0 0 16 22"
          fill="none"
          style={{ display: "none" }}
        >
          <path
            d="M4.2 3.2c1.4-.2 2.7-.2 3.8.5 1.1-.7 2.4-.7 3.8-.5M8 3.7v14.6M4.2 18.8c1.4.2 2.7.2 3.8-.5 1.1.7 2.4.7 3.8.5"
            stroke="#FFFFFF"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.2 3.2c1.4-.2 2.7-.2 3.8.5 1.1-.7 2.4-.7 3.8-.5M8 3.7v14.6M4.2 18.8c1.4.2 2.7.2 3.8-.5 1.1.7 2.4.7 3.8.5"
            stroke={CORAL}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Petite unboxed handwritten label — crisp white halo + delicate coral ink */}
      <span
        ref={labelRef}
        className="whitespace-nowrap"
        style={{
          display: "none",
          fontFamily: "var(--font-hand)",
          fontSize: "1.42rem",
          fontWeight: 400,
          lineHeight: 0.92,
          letterSpacing: "0.015em",
          color: CORAL,
          WebkitTextStroke: "3.4px #FFFFFF",
          paintOrder: "stroke fill",
          filter: "drop-shadow(0 1px 1.2px rgba(0, 0, 0, 0.14))",
          transform: "translateY(-1px)",
        }}
      />
    </div>
  );
}
