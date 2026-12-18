'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Code2,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write formatted content...',
  minHeight = '140px',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value, sourceMode]);

  const exec = (command: string, commandValue?: string) => {
    if (sourceMode || !editorRef.current) return;
    editorRef.current.focus();
    try {
      document.execCommand(command, false, commandValue);
      onChange(editorRef.current.innerHTML);
    } catch {
      // ignore unsupported browser command
    }
  };

  const handleLink = () => {
    if (sourceMode || !editorRef.current) return;
    const url = window.prompt('Enter link URL (https://... or /path):', 'https://');
    if (url && url.trim()) {
      exec('createLink', url.trim());
    }
  };

  const toolbarBtnClass =
    'rounded-lg p-1.5 text-gray-700 transition hover:bg-[#EDE1C7]/70 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white';

  return (
    <div className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-white dark:border-[#2D3844] dark:bg-[#192028]">
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#EFE9D8] bg-[#FAF8F3] px-2.5 py-1.5 dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            title="Bold"
            onClick={() => exec('bold')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Italic"
            onClick={() => exec('italic')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Underline"
            onClick={() => exec('underline')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />
          <button
            type="button"
            title="Section Heading"
            onClick={() => exec('formatBlock', 'h3')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Bullet List"
            onClick={() => exec('insertUnorderedList')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Numbered List"
            onClick={() => exec('insertOrderedList')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-[#E6DEC8] dark:bg-[#2D3844]" />
          <button
            type="button"
            title="Align Left"
            onClick={() => exec('justifyLeft')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Align Center"
            onClick={() => exec('justifyCenter')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Insert Link"
            onClick={handleLink}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Clear Formatting"
            onClick={() => exec('removeFormat')}
            className={toolbarBtnClass}
            disabled={sourceMode}
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSourceMode((v) => !v)}
          title="Toggle HTML Source"
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
            sourceMode
              ? 'bg-[#A57C36] text-white'
              : 'text-gray-600 hover:bg-[#EDE1C7]/70 dark:text-slate-300 dark:hover:bg-white/10'
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          {sourceMode ? 'Visual' : 'HTML'}
        </button>
      </div>

      {sourceMode ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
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
            onInput={() => onChange(editorRef.current?.innerHTML || '')}
            style={{ minHeight }}
            className="prose prose-sm max-w-none p-3 text-xs leading-relaxed text-gray-800 outline-none dark:prose-invert dark:text-slate-100 [&_h3]:text-sm [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-[#A57C36] [&_a]:underline"
          />
        </div>
      )}
    </div>
  );
}
