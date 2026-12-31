import type { Question } from '@/content/service-pages/types';
import { Bracket } from '../Mark';

/** Common questions that unfold into answers. */
export function Questions({ questions }: { questions: Question[] }) {
  return (
    <section className="questions">
      <h2>Common questions</h2>
      <div>
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>
              {question}
              <Bracket kind="shut" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
