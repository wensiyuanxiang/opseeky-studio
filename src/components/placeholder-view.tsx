type PlaceholderViewProps = {
  title: string;
  subtitle: string;
  points: string[];
};

export function PlaceholderView({ title, subtitle, points }: PlaceholderViewProps) {
  return (
    <section className="panel">
      <header className="panel-header">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </header>
      <ul className="panel-list">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
