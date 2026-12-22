(() => {
    function initQuiz(quiz) {
        const answer = quiz.dataset.answer;
        const feedback = quiz.querySelector('[data-quiz-feedback]');
        const explanation = quiz.querySelector('[data-quiz-explanation]');
        const buttons = [...quiz.querySelectorAll('[data-choice]')];
        let isSolved = false;

        for (const button of buttons) {
            button.addEventListener('click', () => {
                if (isSolved) {
                    return;
                }

                if (button.dataset.choice === answer) {
                    isSolved = true;
                    button.dataset.state = 'correct';
                    button.disabled = true;

                    for (const other of buttons) {
                        if (other !== button) {
                            other.disabled = true;
                        }
                    }

                    if (feedback) {
                        const detail = explanation?.textContent?.trim();
                        feedback.dataset.tone = 'ok';
                        feedback.textContent = detail ? `Exact. ${detail}` : 'Exact.';
                    }

                    return;
                }

                button.dataset.state = 'wrong';
                button.disabled = true;

                if (feedback) {
                    feedback.dataset.tone = 'err';
                    feedback.textContent = 'Pas encore. Relis le point clé et réessaie.';
                }
            });
        }
    }

    for (const quiz of document.querySelectorAll('[data-quiz]')) {
        initQuiz(quiz);
    }
})();
