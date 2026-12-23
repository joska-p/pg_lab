import { useState } from 'react';
import type { ReactNode } from 'react';

interface QuizOption {
    readonly id: string;
    readonly label: ReactNode;
}

interface QuizProps {
    readonly answer: string;
    readonly question: ReactNode;
    readonly options: readonly QuizOption[];
    readonly explanation: ReactNode;
}

export function Quiz({ answer, question, options, explanation }: QuizProps) {
    const [wrongChoices, setWrongChoices] = useState<ReadonlySet<string>>(() => new Set());
    const [isSolved, setIsSolved] = useState(false);
    const [hasWrongTry, setHasWrongTry] = useState(false);

    const handleChoice = (choiceId: string) => {
        if (isSolved || wrongChoices.has(choiceId)) {
            return;
        }

        if (choiceId === answer) {
            setIsSolved(true);
            setHasWrongTry(false);

            return;
        }

        setHasWrongTry(true);
        setWrongChoices((previous) => new Set(previous).add(choiceId));
    };

    const feedback =
        isSolved || hasWrongTry ? (
            <p className="quiz-feedback" data-tone={isSolved ? 'ok' : 'err'} aria-live="polite">
                {isSolved ? (
                    <>Exact. {explanation}</>
                ) : (
                    'Pas encore. Relis le point clé et réessaie.'
                )}
            </p>
        ) : (
            <p className="quiz-feedback" aria-live="polite" />
        );

    return (
        <div className="quiz">
            <h3 className="quiz-question">{question}</h3>
            <div className="quiz-options">
                {options.map((option) => {
                    const isCorrect = isSolved && option.id === answer;
                    const isWrong = wrongChoices.has(option.id);
                    let state: 'correct' | 'wrong' | undefined;

                    if (isCorrect) {
                        state = 'correct';
                    } else if (isWrong) {
                        state = 'wrong';
                    }

                    return (
                        <button
                            key={option.id}
                            type="button"
                            className="quiz-option"
                            data-choice={option.id}
                            data-state={state}
                            disabled={isSolved || isWrong}
                            onClick={() => handleChoice(option.id)}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
            {feedback}
        </div>
    );
}
