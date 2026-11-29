import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { useKeepFocus } from "./useKeepFocus";

function Game() {
  const keep = useKeepFocus<HTMLDivElement>();
  const [step, setStep] = useState(1);
  const [off, setOff] = useState(false);
  return (
    <>
      <div ref={keep} tabIndex={-1} role="group" aria-label="Game">
        <button key={step} type="button" onClick={() => setStep(step + 1)}>
          Answer {step}
        </button>
        <button type="button" disabled={off} onClick={() => setOff(true)}>
          Use once
        </button>
      </div>
      <button type="button" onClick={() => setStep(step + 1)}>
        Change from outside
      </button>
    </>
  );
}

const game = () => screen.getByRole("group", { name: "Game" });
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

describe("useKeepFocus", () => {
  it("takes the focus when the focused button is replaced", async () => {
    render(<Game />);
    await userEvent.click(screen.getByRole("button", { name: "Answer 1" }));
    await waitFor(() => expect(game()).toHaveFocus());
  });

  it("takes the focus when the focused button is switched off", async () => {
    render(<Game />);
    await userEvent.click(screen.getByRole("button", { name: "Use once" }));
    await waitFor(() => expect(game()).toHaveFocus());
  });

  it("leaves the focus alone when it is somewhere else", async () => {
    render(<Game />);
    const outside = screen.getByRole("button", { name: "Change from outside" });
    await userEvent.click(outside);
    expect(await screen.findByRole("button", { name: "Answer 2" })).toBeInTheDocument();
    await nextFrame();
    await nextFrame();
    expect(outside).toHaveFocus();
  });
});
