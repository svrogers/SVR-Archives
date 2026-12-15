import { useEffect, useLayoutEffect, useRef, useState } from "react";
import CRT from "./crt.tsx";
import TheCube from "./box.tsx";
import { MAX_INCEPTION_DEPTH, frameDepth } from "./inceptionDepth.ts";
import "./inception.css";

/** Width (px) the site is laid out at inside the TV, before being scaled down to fit. */
const VIRTUAL_WIDTH = 1000;

/** The site, rendered at desktop width in an iframe and scaled down to fit the screen. */
function SiteScreen({ src }: { src: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 600 });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const { width, height } = wrap.getBoundingClientRect();
      const scale = width / VIRTUAL_WIDTH;
      setSize({ scale, height: height / scale });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="crt-iframe-wrap" ref={wrapRef}>
      <iframe
        className="crt-iframe"
        src={src}
        title="SVR Archives on the CRT"
        style={{
          width: VIRTUAL_WIDTH,
          height: size.height,
          transform: `scale(${size.scale})`,
        }}
      />
    </div>
  );
}

function StartScreen({ onStart }: { onStart: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Pressing Enter anywhere on the page counts as clicking "enter".
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.defaultPrevented) return;
      // A focused button or link already turns Enter into its own click.
      if ((e.target as Element | null)?.closest?.("button, a, input, textarea, select")) return;
      // The start screen stays mounted while the TV is off: ignore Enter then.
      if (rootRef.current?.closest(".screen-content.off")) return;
      e.preventDefault();
      onStart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onStart]);

  return (
    <div className="crt-start" ref={rootRef}>
      <section className="crt-start-cube">
        <TheCube xRotationDirBool={true} yRotationDirBool={true} topBottomPerspBool={false} />
      </section>
      <h1 className="crt-start-title">svr archives</h1>
      <button className="crt-start-button" onClick={onStart} autoFocus>
        enter
      </button>
      <p className="crt-start-hint">press enter</p>
      <section className="crt-start-cube">
        <TheCube  xRotationDirBool={true} yRotationDirBool={false} topBottomPerspBool={true} />
      </section>
    </div>
  );
}

/** Leave the Inception page: back in history if we came from this site, else home. */
function leaveInception() {
  // Inside a CRT iframe: swap this frame back to the page it came from, without
  // touching history (history.back() here would move the top-level window).
  if (window.self !== window.top) {
    window.location.replace(document.referrer || "/");
    return;
  }
  const cameFromSite =
    document.referrer !== "" &&
    new URL(document.referrer).origin === window.location.origin;
  if (cameFromSite && window.history.length > 1) {
    window.history.back();
  } else {
    window.location.href = "/";
  }
}

/** Shown while the TV is switched off. Pressing the power button again dismisses it. */
function GoBackScreen() {
  return (
    <div className="crt-start">
      <section className="crt-start-cube">
        <TheCube xRotationDirBool={false} yRotationDirBool={true} topBottomPerspBool={false} />
      </section>
      <h1 className="crt-start-title">Do you really want to go back?</h1>
      <button className="crt-start-button" onClick={leaveInception} autoFocus>
        BACK
      </button>
      <p className="crt-start-hint">press power to stay</p>
      <section className="crt-start-cube">
        <TheCube xRotationDirBool={false} yRotationDirBool={false} topBottomPerspBool={true} />
      </section>
    </div>
  );
}

/** Shown instead of the start screen once MAX_INCEPTION_DEPTH TVs are nested. */
function MaxDepthScreen() {
  return (
    <div className="crt-start">
      <section className="crt-start-cube">
        <TheCube xRotationDirBool={true} yRotationDirBool={false} topBottomPerspBool={false} />
      </section>
      <h1 className="crt-start-title">max_inception_depth</h1>
      <section className="crt-start-cube">
        <TheCube xRotationDirBool={false} yRotationDirBool={true} topBottomPerspBool={true} />
      </section>
    </div>
  );
}

export default function Inception({ siteSrc = "/" }: { siteSrc?: string }) {
  const [started, setStarted] = useState(false);
  const [tooDeep, setTooDeep] = useState(false);

  // Only allow MAX_INCEPTION_DEPTH TVs inside TVs.
  useEffect(() => {
    setTooDeep(frameDepth() >= MAX_INCEPTION_DEPTH);
  }, []);

  return (
    <div className="inception">
      <CRT flush={started && !tooDeep} offContent={<GoBackScreen />}>
        {tooDeep ? (
          <MaxDepthScreen />
        ) : started ? (
          <SiteScreen src={siteSrc} />
        ) : (
          <StartScreen onStart={() => setStarted(true)} />
        )}
      </CRT>
    </div>
  );
}
