import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./WelcomePage.scss";

import shelfArt from "../../assets/images/welcome-shelf.png";

// Leaving happens in two steps: everything fades up, then the page slides away to reveal the shelf.
const FADE_MS = 700;
const LIFT_MS = 750;

type Phase = "idle" | "fading" | "lifting";

interface WelcomePageProps {
  // Called once the page has fully slid away.
  onDone: () => void;
}

// The order in which pieces rise in and fade out.
const reveal = (i: number) => ({ "--i": i }) as CSSProperties;

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function WelcomePage({ onDone }: WelcomePageProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (phase === "idle") return;
    const still = prefersReducedMotion();
    const timer =
      phase === "fading"
        ? setTimeout(() => setPhase("lifting"), still ? 0 : FADE_MS)
        : setTimeout(() => onDoneRef.current(), still ? 0 : LIFT_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const leave = () => {
    if (phase === "idle") setPhase("fading");
  };

  return (
    <div className="welcome" data-phase={phase} aria-hidden={phase === "lifting" || undefined}>
      <header className="welcome__bar">
        <span className="welcome__brand welcome__reveal" style={reveal(0)}>
          Foliora
        </span>
        <button
          type="button"
          className="welcome__enter welcome__reveal"
          style={reveal(0)}
          onClick={leave}
          disabled={phase !== "idle"}
        >
          Go to Shelf
        </button>
      </header>

      <div className="welcome__body">
        <h1 className="welcome__title welcome__reveal" style={reveal(1)}>
          Organize your books in <br />
          the digital book shelf
        </h1>
        <p className="welcome__text welcome__reveal" style={reveal(2)}>
          Have you ever dreamed of having your own library, where you can organize your books just the way you like?
          Foliora gives you that, in the digital world.
        </p>
        <img className="welcome__art welcome__reveal" style={reveal(3)} src={shelfArt} alt="" draggable={false} />
      </div>
    </div>
  );
}

export default WelcomePage;
