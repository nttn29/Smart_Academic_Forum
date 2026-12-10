import React from 'react';
import { BookOpen, Download, Eye, FileText, RefreshCw } from 'lucide-react';
import { resourceFile } from '../../../services/apiFetch';

function cleanMathAndFormatting(text) {
  if (!text) return text;
  return text
    .replace(/\$\\Sigma\$/g, 'Σ')
    .replace(/\$\\sigma\$/g, 'σ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\Sigma/g, 'Σ')
    .replace(/\$\\pi\$/g, 'π')
    .replace(/\$\\alpha\$/g, 'α')
    .replace(/\$\\beta\$/g, 'β')
    .replace(/\$\\Delta\$/g, 'Δ')
    .replace(/\$\\delta\$/g, 'δ')
    .replace(/\$\\mu\$/g, 'μ')
    .replace(/\$\\lambda\$/g, 'λ')
    .replace(/\$\\theta\$/g, 'θ')
    .replace(/\$\\infty\$/g, '∞')
    .replace(/\$\\approx\$/g, '≈')
    .replace(/\$\\neq\$/g, '≠')
    .replace(/\$\\le(q)?\$/g, '≤')
    .replace(/\$\\ge(q)?\$/g, '≥')
    .replace(/\$\\times\$/g, '×')
    .replace(/\$\\div\$/g, '÷')
    .replace(/\$\\pm\$/g, '±')
    .replace(/\$([^$]+)\$/g, '$1'); // strip dollar delimiters around inline math
}

function renderInlineFormatting(text) {
  if (!text) return text;
  const cleaned = cleanMathAndFormatting(text);
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      parts.push(cleaned.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={match.index}
          className="px-1.5 py-0.5 mx-0.5 bg-blue-50 text-blue-700 border border-blue-200/70 rounded text-[11px] font-mono font-medium"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic text-slate-800">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < cleaned.length) {
    parts.push(cleaned.slice(lastIndex));
  }
  return parts.length > 0 ? parts : cleaned;
}

export function FormattedMessageText({ text }) {
  if (!text) return null;
  const lines = text.split('\n');
  const elements = [];
  let inCodeBlock = false;
  let codeLines = [];
  let codeLang = '';

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Code block toggle (```)
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        elements.push(
          <div key={`code-${i}`} className="my-2 rounded-lg overflow-hidden border border-slate-700 bg-slate-900 text-slate-100">
            {codeLang && (
              <div className="bg-slate-800/90 px-3 py-1 text-[11px] font-mono text-slate-400 border-b border-slate-700">
                {codeLang}
              </div>
            )}
            <pre className="p-3 text-xs font-mono overflow-x-auto whitespace-pre leading-normal">
              <code>{codeLines.join('\n')}</code>
            </pre>
          </div>
        );
        codeLines = [];
        codeLang = '';
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLang = trimmed.replace(/^```/, '').trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    // Divider
    if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
      elements.push(<hr key={i} className="my-2 border-slate-200" />);
      continue;
    }

    // Headings: ### or ## or #
    if (/^#{1,6}\s*/.test(trimmed)) {
      const headingText = trimmed.replace(/^#{1,6}\s*/, '');
      elements.push(
        <h4 key={i} className="font-bold text-xs sm:text-sm text-[#0F2942] mt-2 mb-1">
          {renderInlineFormatting(headingText)}
        </h4>
      );
      continue;
    }

    // Bullet points: * or - or • or +
    if (/^[-*•+]\s+/.test(trimmed)) {
      const bulletText = trimmed.replace(/^[-*•+]\s+/, '');
      elements.push(
        <div key={i} className="flex items-start gap-2 my-1 pl-1">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 mt-1.5" />
          <span className="text-slate-800 text-xs sm:text-sm leading-relaxed">
            {renderInlineFormatting(bulletText)}
          </span>
        </div>
      );
      continue;
    }

    // Numbered lists: 1. or 2.
    if (/^\d+\.\s+/.test(trimmed)) {
      const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (match) {
        elements.push(
          <div key={i} className="flex items-start gap-1.5 my-1 pl-1">
            <span className="font-bold text-blue-700 text-xs shrink-0">{match[1]}</span>
            <span className="text-slate-800 text-xs sm:text-sm leading-relaxed">
              {renderInlineFormatting(match[2])}
            </span>
          </div>
        );
        continue;
      }
    }

    // Empty line
    if (!trimmed) {
      elements.push(<div key={i} className="h-1.5" />);
      continue;
    }

    // Standard line
    elements.push(
      <p key={i} className="text-xs sm:text-sm leading-relaxed text-slate-800 my-0.5">
        {renderInlineFormatting(rawLine)}
      </p>
    );
  }

  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <pre key="code-unclosed" className="p-3 my-2 text-xs font-mono rounded-lg bg-slate-900 text-slate-100 overflow-x-auto whitespace-pre">
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-0.5 text-left">{elements}</div>;
}

export default function CopilotMessageList({
  messages,
  isThinking,
  isAnalyzingAttachment = false,
  messagesEndRef,
  onResourceError
}) {
  const handleOpenResource = async (doc, download = false) => {
    try {
      await resourceFile(doc, download);
    } catch (err) {
      onResourceError?.(err.message || 'Không thể mở tài liệu từ Kho tài liệu.');
    }
  };

  return (
    <div className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-slate-50/60">
      {messages.map((message) => (
        <div
          key={message.id}
          className={`flex items-start gap-2.5 ${
            message.sender === 'user' ? 'flex-row-reverse' : ''
          }`}
        >
          {message.sender === 'user' ? (
            <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-xs">
              M
            </div>
          ) : (
            <img
              src="/academic-copilot.svg"
              alt="AI Academic"
              width="28"
              height="28"
              className="w-7 h-7 rounded-full object-contain shrink-0 mt-0.5 shadow-xs"
              draggable={false}
            />
          )}

          <div className={`max-w-[85%] ${message.sender === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              role={message.isNotice ? 'alert' : undefined}
              className={`p-3 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                message.sender === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-none'
                  : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none'
              }`}
            >
              {message.sender === 'user' && message.attachment && (
                <div className="mb-2">
                  {message.attachment.type === 'image' && message.attachment.previewUrl ? (
                    <img
                      src={message.attachment.previewUrl}
                      alt={message.attachment.name}
                      className="max-h-36 rounded-xl border border-white/25 object-contain bg-white/10 mb-1.5"
                    />
                  ) : null}
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/15 text-[11px] font-medium text-white max-w-full">
                    <FileText size={12} className="shrink-0" />
                    <span className="truncate">{message.attachment.name}</span>
                    {message.attachment.sizeLabel && (
                      <span className="opacity-80 shrink-0">({message.attachment.sizeLabel})</span>
                    )}
                  </div>
                </div>
              )}

              {message.sender === 'user' || message.isNotice ? (
                <p className="whitespace-pre-line text-left">{message.text}</p>
              ) : (
                <FormattedMessageText text={message.text} />
              )}

              {message.resources && message.resources.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 text-[11px] space-y-1.5">
                  <p className="font-bold text-[#0F2942] flex items-center gap-1.5">
                    <BookOpen size={12} className="text-blue-600 shrink-0" />
                    <span>Tài liệu tìm thấy trong Kho tài liệu ({message.resources.length}):</span>
                  </p>
                  <div className="space-y-1.5">
                    {message.resources.map((doc) => (
                      <div
                        key={doc.id || doc.title}
                        className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {doc.subjectCode && (
                              <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-bold text-[10px]">
                                #{doc.subjectCode}
                              </span>
                            )}
                            <span className="font-bold text-slate-800 text-[11.5px] truncate">
                              {doc.title}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                            {[doc.category, doc.teacher].filter(Boolean).join(' · ')}
                          </p>
                        </div>

                        {doc.available && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenResource(doc, false)}
                              className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              title="Xem tài liệu"
                            >
                              <Eye size={11} />
                              <span>Xem</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenResource(doc, true)}
                              className="p-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-blue-600 cursor-pointer transition-colors"
                              title="Tải xuống"
                              aria-label={`Tải xuống ${doc.title}`}
                            >
                              <Download size={11} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {message.sources && message.sources.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 text-[11px]">
                  <p className="font-bold text-slate-600 flex items-center gap-1 mb-1">
                    <BookOpen size={12} className="text-blue-600" />
                    <span>Nguồn tài liệu tham chiếu:</span>
                  </p>
                  <ul className="space-y-0.5 pl-3 list-disc text-blue-700">
                    {message.sources.map((source, index) => (
                      <li key={`${message.id}-${index}`}>{source}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1 block">{message.time}</span>
          </div>
        </div>
      ))}

      {isThinking && (
        <div className="flex items-center gap-2 text-xs text-slate-500 italic pl-9">
          <RefreshCw size={13} className="animate-spin text-blue-600" />
          <span>
            {isAnalyzingAttachment
              ? 'AI Academic đang đọc tệp đính kèm và tra cứu Kho tài liệu...'
              : 'AI Academic đang tra cứu tài nguyên học thuật DTU...'}
          </span>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
