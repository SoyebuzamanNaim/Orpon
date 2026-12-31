import type { ReactNode } from "react";

export function DocumentLayout({
  children,
  sections,
}: {
  children: ReactNode;
  sections: readonly { id: string; title: string }[];
}) {
  return (
    <div className="document-layout">
      <aside className="document-contents">
        <nav aria-label="On this page">
          <p>On this page</p>
          {sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>
      </aside>
      <div className="content-page stack">{children}</div>
    </div>
  );
}
