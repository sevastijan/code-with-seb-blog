/** A titled paragraph. */
export interface Note {
  title: string;
  text: string;
}

/** A note with short facts, such as who it is for and how long it takes. */
export interface Offer extends Note {
  facts: Record<string, string>;
}

/** Offers under one heading. */
export interface OfferGroup {
  title: string;
  lead?: string;
  items: Offer[];
}

/** Tools of one kind. */
export interface ToolGroup {
  title: string;
  items: string[];
}

export interface Question {
  question: string;
  answer: string;
}

/** Everything that a page of a service says. */
export interface ServicePage {
  /** Title and description for search engines. */
  meta: { title: string; description: string };
  title: string;
  lead: string;
  offers: OfferGroup;
  engagements?: OfferGroup;
  promises: { title: string; items: Note[] };
  stack?: ToolGroup[];
  steps: Note[];
  questions: Question[];
  contact: { title: string; lead: string };
}
