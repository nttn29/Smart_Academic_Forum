import React, { useState } from 'react';
import { initialForName } from './initialForName';

export default function AccountAvatar({ name, src, className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const validSrc = typeof src === 'string' && src.trim() ? src.trim() : '';
  const showImage = Boolean(validSrc && failedSrc !== validSrc);

  if (showImage) {
    return (
      <img
        src={validSrc}
        alt={`Ảnh đại diện ${name || 'người dùng'}`}
        onError={() => setFailedSrc(validSrc)}
        className={`inline-block shrink-0 rounded-full object-cover bg-blue-100 ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={`Ảnh đại diện ${name || 'người dùng'}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 ${className}`}
    >
      {initialForName(name)}
    </span>
  );
}
