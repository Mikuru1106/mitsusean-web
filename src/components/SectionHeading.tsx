import '../section-heading.css';

type SectionHeadingProps = {
  id: string;
  title: string;
  accent: string;
  subtitle: string;
};

export default function SectionHeading({ id, title, accent, subtitle }: SectionHeadingProps) {
  return (
    <header className="section-heading">
      <h2 id={id}>
        {title}<span>{accent}
          <svg viewBox="0 0 164 18" fill="none" aria-hidden="true">
            <path d="M4 14Q58 0 159 7L93 14" pathLength="1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </h2>
      <p lang="en">{subtitle}</p>
    </header>
  );
}
