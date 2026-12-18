'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Palette,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Unlink,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
}

export function sanitizeEditorHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|form|input)[^>]*>/gi, '')
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '#');
}

const FONT_SIZES = [
  { label: 'Default', value: '3' },
  { label: 'Small (12px)', value: '2' },
  { label: 'Normal (14px)', value: '3' },
  { label: 'Medium (16px)', value: '4' },
  { label: 'Large (18px)', value: '5' },
  { label: 'XL (24px)', value: '6' },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write formatted content...',
  minHeight = '160px',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [textColor, setTextColor] = useState('#111827');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');
  const [lineHeight, setLineHeight] = useState('1.6');

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = sanitizeEditorHtml(value || '');
    }
  }, [value, sourceMode]);

  const emitSanitized = () => {
    if (!editorRef.current) return;
    onChange(sanitizeEditorHtml(editorRef.current.innerHTML));
  };

  const exec = (command: string, commandValue?: string) => {
    if (sourceMode || !editorRef.current) return;
    editorRef.current.focus();
    try {
      document.execCommand('styleWithCSS', false, 'true');
      document.execCommand(command, false, commandValue);
      emitSanitized();
    } catch {
      // fallback without styleWithCSS
      try {
        document.execCommand(command, false, commandValue);
        emitSanitized();
      } catch {
        // ignore unsupported browser command
      }
    }
  };

  const applyLineHeight = (lh: string) => {
    setLineHeight(lh);
    if (sourceMode || !editorRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    editorRef.current.focus();
    const anchor = sel.anchorNode;
    const block = (
      anchor?.nodeType === Node.ELEMENT_NODE ? (anchor as HTMLElement) : anchor?.parentElement
    )?.closest('p, div, h1, h2, h3, h4, li') as HTMLElement | null;
    if (block && editorRef.current.contains(block) && block !== editorRef.current) {
      block.style.lineHeight = lh;
      block.style.marginBottom = lh === '2.0' ? '14px' : lh === '1.75' ? '10px' : '6px';
      emitSanitized();
    }
  };

  const handleLink = () => {
    if (sourceMode || !editorRef.current) return;
    const url = window.prompt('Enter link URL (https://... or /path):', 'https://');
    if (url && url.trim() && !url.trim().toLowerCase().startsWith('javascript:')) {
      exec('createLink', url.trim());
    }
  };

  const btnCls =
    'rounded-lg p-1.5 text-gray-700 transition hover:bg-[#EDE1C7]/70 hover:text-gray-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white';
  const selectCls =
    'rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 outline-none dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200';

  return (
    <div className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-white dark:border-[#2D3844] dark:bg-[#192028]">
      {/* Multi-row responsive rich formatting toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#EFE9D8] bg-[#FAF8F3] px-2.5 py-2 dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex flex-wrap items-center gap-1">
          {/* Heading Level */}
          <select
            aria-label="Heading Level"
            defaultValue="p"
            disabled={sourceMode}
            onChange={(e) => {
              exec('formatBlock', e.target.value);
              e.target.value = 'p';
            }}
            className={selectCls}
          >
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
          </select>

          {/* Font Size */}
          <select
            aria-label="Font Size"
            defaultValue="3"
            disabled={sourceMode}
            onChange={(e) => exec('fontSize', e.target.value)}
            className={selectCls}
          >
            {FONT_SIZES.map((fs) => (
              <option key={fs.label} value={fs.value}>
                {fs.label}
              </option>
            ))}
          </select>

          {/* Paragraph Spacing / Line Height */}
          <select
            aria-label="Line Height & Spacing"
            value={lineHeight}
            disabled={sourceMode}
            onChange={(e) => applyLineHeight(e.target.value)}
            className={selectCls}
            title="Line Height & Paragraph Spacing"
          >
            <option value="1.25">Tight (1.25)</option>
            <option value="1.6">Normal (1.6)</option>
            <option value="1.75">Relaxed (1.75)</option>
            <option value="2.0">Loose (2.0)</option>
          </select>

          <span className="mx-0.5 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />

          <button type="button" title="Bold" onClick={() => exec('bold')} className={btnCls} disabled={sourceMode}>
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Italic" onClick={() => exec('italic')} className={btnCls} disabled={sourceMode}>
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Underline" onClick={() => exec('underline')} className={btnCls} disabled={sourceMode}>
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Strikethrough"
            onClick={() => exec('strikeThrough')}
            className={btnCls}
            disabled={sourceMode}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />

          {/* Text Color Picker */}
          <label
            title="Text Color"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-gray-700 hover:bg-[#EDE1C7]/70 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <Palette className="h-3.5 w-3.5" />
            <input
              type="color"
              aria-label="Text Color"
              value={textColor}
              disabled={sourceMode}
              onChange={(e) => {
                setTextColor(e.target.value);
                exec('foreColor', e.target.value);
              }}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>

          {/* Highlight Color Picker */}
          <label
            title="Highlight Text Color"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-gray-700 hover:bg-[#EDE1C7]/70 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <Highlighter className="h-3.5 w-3.5" />
            <input
              type="color"
              aria-label="Highlight Color"
              value={highlightColor}
              disabled={sourceMode}
              onChange={(e) => {
                setHighlightColor(e.target.value);
                exec('hiliteColor', e.target.value);
              }}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>

          <span className="mx-0.5 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />

          <button type="button" title="Align Left" onClick={() => exec('justifyLeft')} className={btnCls} disabled={sourceMode}>
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Align Center" onClick={() => exec('justifyCenter')} className={btnCls} disabled={sourceMode}>
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Align Right" onClick={() => exec('justifyRight')} className={btnCls} disabled={sourceMode}>
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Justify" onClick={() => exec('justifyFull')} className={btnCls} disabled={sourceMode}>
            <AlignJustify className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />

          <button
            type="button"
            title="Bulleted List"
            onClick={() => exec('insertUnorderedList')}
            className={btnCls}
            disabled={sourceMode}
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Numbered List"
            onClick={() => exec('insertOrderedList')}
            className={btnCls}
            disabled={sourceMode}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Insert Link" onClick={handleLink} className={btnCls} disabled={sourceMode}>
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Remove Link" onClick={() => exec('unlink')} className={btnCls} disabled={sourceMode}>
            <Unlink className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Clear Formatting"
            onClick={() => exec('removeFormat')}
            className={btnCls}
            disabled={sourceMode}
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (sourceMode) {
              onChange(sanitizeEditorHtml(value || ''));
            }
            setSourceMode((v) => !v);
          }}
          title="Toggle Secure HTML Source"
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
            sourceMode
              ? 'bg-[#A57C36] text-white'
              : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#EDE1C7]/70 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200 dark:hover:bg-white/10'
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          {sourceMode ? 'Visual Editor' : 'HTML Source'}
        </button>
      </div>

      {sourceMode ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(sanitizeEditorHtml(e.target.value))}
          placeholder={placeholder}
          style={{ minHeight }}
          className="w-full resize-y bg-transparent p-3 font-mono text-xs text-gray-800 outline-none dark:text-slate-100"
        />
      ) : (
        <div className="relative">
          {(!value || value === '<br>') && (
            <span className="pointer-events-none absolute left-3 top-3 text-xs text-gray-400 dark:text-slate-500">
              {placeholder}
            </span>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={emitSanitized}
            onBlur={emitSanitized}
            style={{ minHeight }}
            className="prose prose-sm max-w-none p-3 text-xs leading-relaxed text-gray-800 outline-none dark:prose-invert dark:text-slate-100 [&_h1]:text-xl [&_h1]:font-extrabold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_h4]:text-sm [&_h4]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-[#A57C36] [&_a]:underline"
          />
        </div>
      )}
    </div>
  );
}
