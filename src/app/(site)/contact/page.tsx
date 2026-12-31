import type { Metadata } from 'next';
import { MessageForm } from '@/components/site/page/MessageForm';
import { Closing } from '@/components/site/page/Closing';
import { Questions } from '@/components/site/page/Questions';
import { StagePage } from '@/components/site/page/StagePage';
import { Place } from '@/components/site/stage/Place';
import { contactQuestions } from '@/content/contact';

export const metadata: Metadata = {
  title: "Contact — Let's Talk About Your Project",
  description:
    "Have a project in mind? Let's discuss AI automation, web development, or a technical consulting engagement. I respond within 24 hours.",
  alternates: { canonical: 'https://www.codewithseb.com/contact' },
  openGraph: {
    images: ['/og'],
    title: "Contact — Let's Talk About Your Project",
    description:
      "Have a project in mind? Let's discuss AI automation, web development, or a technical consulting engagement.",
  },
};

const EMAIL = 'hello@codewithseb.com';

/** The contact form right on the opening screen, then answers to common questions. */
export default function ContactPage() {
  return (
    <StagePage>
      <section className="message first">
        <div>
          <Place half="s" turn={0.3} />
          <h1>Where is it stuck?</h1>
          <p>
            Tell me what you’re working on. No pitch, no sales call, just a straight answer on
            whether I can help, within 24 hours.
          </p>
        </div>
        <MessageForm />
      </section>
      <Questions questions={contactQuestions} />
      <Closing
        title="Prefer e-mail?"
        lead="It lands in the same inbox."
        link={{ name: EMAIL, href: `mailto:${EMAIL}` }}
      />
    </StagePage>
  );
}
