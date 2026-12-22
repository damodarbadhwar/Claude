"use client";

import { library } from "@openuidev/intelligent-ui-library";
import { Renderer } from "@openuidev/react-lang";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { type Answer, ANSWERS, detailsIn, findAnswer, NO_ANSWER } from "./answers";
import styles from "./ask.module.css";

type Asked = { key: number; text: string; answer: Answer | null; details: Record<string, string> };

export default function Ask({
  onUseMessage,
  onGoTo,
}: {
  onUseMessage: (message: string) => void;
  onGoTo: (section: string) => void;
}) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<Asked | null>(null);
  const answerBox = useRef<HTMLDivElement>(null);

  const ask = (question: string, answer: Answer | null) =>
    setAsked((previous) => ({
      key: (previous?.key ?? 0) + 1,
      text: question,
      answer,
      details: detailsIn(question),
    }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    if (question) ask(question, findAnswer(question));
  };

  const onAction = (message: string) => {
    if (message === "use-typed") onUseMessage(asked?.text ?? "");
    else if (message.startsWith("use:")) onUseMessage(message.slice(4));
    else if (message.startsWith("goto:")) onGoTo(message.slice(5));
    else if (message.startsWith("ask:")) {
      const next = ANSWERS.find((a) => a.id === message.slice(4));
      if (!next) return;
      ask(next.question, next);
      // Follow-ups sit at the end of an answer, so bring the start of the new one into view.
      answerBox.current?.scrollIntoView();
    }
  };

  return (
    <div className={styles.ask}>
      <h2>Ask about Bluewater</h2>
      <form onSubmit={submit}>
        <input
          aria-label="Your question about Bluewater"
          placeholder="What could my 3-bed earn?"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">Ask</button>
      </form>
      <div className={styles.suggestions}>
        {ANSWERS.map((answer) => (
          <button
            key={answer.id}
            type="button"
            aria-pressed={asked?.answer === answer}
            onClick={() => ask(answer.question, answer)}
          >
            {answer.question}
          </button>
        ))}
      </div>
      {asked && (
        <div ref={answerBox} className={styles.answer}>
          <p className={styles.question}>You asked: {asked.text}</p>
          <StreamedAnswer
            key={asked.key}
            program={asked.answer?.program ?? NO_ANSWER}
            details={asked.details}
            onAction={onAction}
          />
        </div>
      )}
      <p className={styles.note}>
        Prototype: these answers are scripted, using only what&apos;s on this profile.
      </p>
    </div>
  );
}

/** Reveals a scripted program piece by piece, the way a model's reply would arrive. */
function StreamedAnswer({
  program,
  details,
  onAction,
}: {
  program: string;
  details: Record<string, string>;
  onAction: (message: string) => void;
}) {
  const source = program.trim();
  const [length, setLength] = useState(0);
  const streaming = length < source.length;

  useEffect(() => {
    if (!streaming) return;
    const timer = setTimeout(() => setLength((n) => n + 90), 30);
    return () => clearTimeout(timer);
  }, [length, streaming]);

  return (
    <div aria-live="polite" aria-busy={streaming}>
      <Renderer
        response={source.slice(0, length)}
        library={library}
        isStreaming={streaming}
        initialState={details}
        onAction={(event) => onAction(event.humanFriendlyMessage ?? "")}
        onError={(errors) => {
          if (errors.length && !streaming) console.error("[openui]", JSON.stringify(errors));
        }}
      />
    </div>
  );
}
