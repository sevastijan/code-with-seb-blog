import type { ReactNode } from 'react';
import { MessageForm } from './MessageForm';

interface MessageSectionProps {
  title: string;
  lead: string;
  /** Says more under the lead, such as the e-mail address. */
  children?: ReactNode;
}

/** The contact form beside the words that ask for a message. */
export function MessageSection({ title, lead, children }: MessageSectionProps) {
  return (
    <section id="contact" className="message">
      <div>
        <h2>{title}</h2>
        <p>{lead}</p>
        {children}
      </div>
      <MessageForm />
    </section>
  );
}
