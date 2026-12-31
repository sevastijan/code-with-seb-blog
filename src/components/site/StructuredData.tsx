/** Structured data for search engines. Several schemas may go into one element. */
export function StructuredData({ data }: { data: object | object[] }) {
  // An escaped "<" keeps a title with a tag in it from closing the element.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
