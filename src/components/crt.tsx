import "./crt.css";
import crtPng from "../assets/crt.png";
import { useEffect, useRef, useState } from "react";

function handleToggle(screen: HTMLDivElement, isOn: boolean): Animation {
  screen.getAnimations().forEach((a) => a.cancel());

  if (!isOn) {
    screen.style.overflow = "hidden";
    screen.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 0, offset: 0.4 }, // content fades out before the shrink
        { opacity: 0, offset: 1 },
      ],
      { duration: 900, fill: "forwards" },
    );
  }

  const offKeyframes: Keyframe[] = [
    {
      transform: "scaleY(1) scaleX(1)",
      backgroundColor: "#111",
      opacity: 1,
      offset: 0,
    },
    {
      transform: "scaleY(0.02) scaleX(1)",
      backgroundColor: "#ffffff",
      opacity: 1,
      offset: 0.4,
    },
    {
      transform: "scaleY(0.02) scaleX(1)",
      backgroundColor: "#ffffff",
      opacity: 1,
      offset: 0.7,
    },
    {
      transform: "scaleY(0.02) scaleX(1)",
      backgroundColor: "#ffffff",
      opacity: 0,
      offset: 1,
    },
  ];
  const onKeyframes: Keyframe[] = [
    // 0% — invisible thin white line (where power-off left it)
    {
      transform: "scaleY(0.02) scaleX(1)",
      backgroundColor: "#ffffff",
      opacity: 0,
      offset: 0,
    },
    // 15% — line appears, still a thin white bar
    {
      transform: "scaleY(0.02) scaleX(1)",
      backgroundColor: "#ffffff",
      opacity: 1,
      offset: 0.15,
    },
    // 60% — expands vertically to full height, color returns to dark
    {
      transform: "scaleY(1) scaleX(1)",
      backgroundColor: "#111",
      opacity: 1,
      offset: 0.6,
    },
    // 100% — expands to full width, settled
    {
      transform: "scaleY(1) scaleX(1)",
      backgroundColor: "#111",
      opacity: 1,
      offset: 1,
    },
  ];
  const animation = screen.animate(isOn ? onKeyframes : offKeyframes, {
    duration: 5000,
    easing: "ease-in-out",
    fill: "forwards",
  });

  return animation;
}

export default function CRT({
  children,
  flush = false,
  offContent,
}: {
  children: React.ReactNode;
  /** Remove the screen padding/scrolling, e.g. when the screen holds an iframe. */
  flush?: boolean;
  /** Shown on the screen while the TV is powered off. Without it, the screen goes blank. */
  offContent?: React.ReactNode;
}) {
  const [isOn, setIsOn] = useState(true);
  const screenWrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prevIsOn = useRef(isOn);
  // useEffect(() => {
  //   if (prevIsOn.current === isOn && screenWrapperRef.current) {
  //     handleToggle(screenWrapperRef.current, true);
  //     return;e
  //   }
  //   prevIsOn.current = isOn;
  //   if (screenWrapperRef.current) handleToggle(screenWrapperRef.current, isOn);
  // }, [isOn]);
  return (
    <>
      <div className="crt-pic">
        <div className="screen-size">
          <div className="screen-content-wrapper" ref={screenWrapperRef}>
            {/* Children stay mounted while off, so e.g. the iframe keeps its page. */}
            <div
              className={`screen-content ${isOn ? "on" : "off"} ${flush ? "flush" : ""}`}
            >
              {children}
            </div>
            {!isOn && offContent && (
              <div className="screen-content">{offContent}</div>
            )}
          </div>
          <div className="screen-bezel"></div>
          <div className="scanlines"></div>
        </div>
        <img className="crt-overlay" src={crtPng.src} alt="" />
        <button
          ref={buttonRef}
          className={`crt-button ${isOn ? "on" : "off"}`}
          onClick={() => {
            setIsOn((prev) => !prev);
            // handleToggle(screenWrapperRef, isOn)
          }}
        ></button>
      </div>
    </>
  );
}
