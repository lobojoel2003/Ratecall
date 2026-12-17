import { GLOSSARY } from '@ratecall/core';

export function Glossary() {
  return (
    <div className="glossary">
      {GLOSSARY.map((entry) => (
        <details key={entry.term} className="glossary__item">
          <summary>{entry.term}</summary>
          <p>{entry.plain}</p>
        </details>
      ))}
    </div>
  );
}
