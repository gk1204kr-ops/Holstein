import React from 'react';

function sanitizeCmsHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|form|input)[^>]*>/gi, '')
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '#');
}

export function RichHtmlContent({
  content,
  className = '',
}: {
  content?: string | null;
  className?: string;
}) {
  if (!content) return null;
  const trimmed = content.trim();
  const hasHtml = /<[a-z][\s\S]*>/i.test(trimmed);

  if (!hasHtml) {
    return <p className={className}>{trimmed}</p>;
  }

  return (
    <div
      className={`prose prose-sm max-w-none [&_a]:font-semibold [&_a]:text-[#1E5B32] [&_a]:underline [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-bold [&_h4]:text-base [&_h4]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(trimmed) }}
    />
  );
}
