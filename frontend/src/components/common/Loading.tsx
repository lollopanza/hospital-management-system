import React from 'react';

interface LoadingProps {
  message?: string;
}

export const Loading: React.FC<LoadingProps> = ({ message = 'Loading...' }) => (
  <div style={{ padding: '1.5rem', textAlign: 'center', color: '#444' }}>
    {message}
  </div>
);

export default Loading;
