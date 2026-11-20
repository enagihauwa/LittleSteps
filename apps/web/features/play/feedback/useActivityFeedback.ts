"use client";

import { useCallback, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useCelebration } from "@/hooks/useCelebration";

import {
  answer as applyAnswer,
  type FeedbackState,
  highlightsAnswer,
  initialFeedback,
  nextQuestion,
} from "./machine";

/**
 * Gentle feedback for one question at a time, the same in every activity.
 *
 *   const feedback = useActivityFeedback();
 *   onClick={() => { const next = feedback.answer(option.isCorrect); ... }}
 *   <FeedbackOverlay feedback={feedback} />
 *   {feedback.highlightAnswer && option.isCorrect ? <glow/> : null}
 *   feedback.reset()   // when moving to the next question
 *
 * `answer` must be called from the tap itself (the sound only plays from a tap). It returns the
 * new state so the renderer can read the counts (`misses`, `hints`, `revealed`) straight away.
 * A right answer starts the small celebration; every message is also on screen as words.
 */
export function useActivityFeedback() {
  const { play } = useAudio();
  const { celebration, celebrate, clear } = useCelebration();
  const [state, setState] = useState<FeedbackState>(initialFeedback);
  // The latest state, so two quick taps in one frame both see the result of the first.
  const latest = useRef<FeedbackState>(initialFeedback);
  const [pulse, setPulse] = useState(0);

  const answer = useCallback(
    (correct: boolean): FeedbackState => {
      const next = applyAnswer(latest.current, correct, Math.random());
      latest.current = next;
      setState(next);
      setPulse((p) => p + 1);
      if (correct) celebrate(1);
      else void play({ text: next.message });
      return next;
    },
    [celebrate, play],
  );

  const reset = useCallback(() => {
    latest.current = nextQuestion();
    setState(latest.current);
  }, []);

  return {
    ...state,
    /** Changes with every answer, so the same reaction can play again. */
    pulse,
    highlightAnswer: highlightsAnswer(state),
    celebration,
    clearCelebration: clear,
    answer,
    reset,
  };
}

export type ActivityFeedback = ReturnType<typeof useActivityFeedback>;
