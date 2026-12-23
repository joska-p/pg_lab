import { ClassroomLink, ExerciseLink } from './components/ClassroomLink';
import { getClassroomDocumentsInGroup } from './documents';
import { CLASSROOM_GROUP_LABELS, CLASSROOM_GROUP_ORDER } from './types';

export function ClassroomIndex() {
    return (
        <>
            <header>
                <p className="eyebrow">partickle · parcours</p>
                <h1>Cours &amp; notes</h1>
                <p className="lede">
                    Les leçons et leurs exercices, les feuilles de référence et le carnet de bord
                    pour construire le système de particules.
                </p>
            </header>

            <main>
                {CLASSROOM_GROUP_ORDER.map((group) => (
                    <section key={group} aria-labelledby={`group-${group}`}>
                        <h2 id={`group-${group}`}>{CLASSROOM_GROUP_LABELS[group]}</h2>
                        <ul className="classroom-list">
                            {getClassroomDocumentsInGroup(group).map((document) => {
                                const exerciseId =
                                    'exerciseScenarioId' in document
                                        ? document.exerciseScenarioId
                                        : undefined;

                                return (
                                    <li key={document.id} className="classroom-entry">
                                        <ClassroomLink to={document.id}>
                                            <span className="classroom-entry-link">
                                                {document.title}
                                            </span>
                                        </ClassroomLink>
                                        {exerciseId === undefined ? null : (
                                            <ExerciseLink exerciseId={exerciseId}>
                                                <span className="classroom-entry-action">
                                                    Faire l'exercice
                                                </span>
                                            </ExerciseLink>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
            </main>
        </>
    );
}
