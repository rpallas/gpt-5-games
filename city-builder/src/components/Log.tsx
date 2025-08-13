import React from 'react';

interface LogProps {
  messages: string[];
}

export function Log({ messages }: LogProps): React.JSX.Element {
  return (
    <div className="log">
      <h3>Events</h3>
      <ul>
        {messages.slice(-8).map((m, i) => (
          <li key={`${i}-${m.slice(0, 8)}`}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

export default Log;


