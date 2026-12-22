import { useState, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';

interface TagInputProps {
  id: string;
  label: string;
  tags: string[];
  placeholder: string;
  onChange: (nextTags: string[]) => void;
  showAddButton?: boolean;
}

export function TagInput({
  id,
  label,
  tags,
  placeholder,
  onChange,
  showAddButton = false,
}: TagInputProps) {
  const [draft, setDraft] = useState('');

  const commitDraft = () => {
    const parts = draft
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existing = new Set(tags.map((item) => item.trim().toLowerCase()));
    const additions: string[] = [];
    for (const part of parts) {
      const key = part.toLowerCase();
      if (!existing.has(key)) {
        existing.add(key);
        additions.push(part);
      }
    }
    if (additions.length > 0) {
      onChange([...tags, ...additions]);
    }
    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitDraft();
      return;
    }
    if (event.key === 'Backspace' && draft.length === 0 && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  };

  const removeTag = (index: number) => {
    onChange(tags.filter((_, i) => i !== index));
  };

  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label} ({tags.length})
      </label>
      <div className={showAddButton ? 'tag-input-row' : undefined}>
        <div className="tag-input">
          {tags.map((tag, idx) => (
            <span key={`${tag}-${idx}`} className="tag-input__chip">
              <span>{tag}</span>
              <button
                type="button"
                className="tag-input__remove"
                onClick={() => removeTag(idx)}
                aria-label={`Remove ${tag}`}
              >
                <X size={12} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            id={id}
            type="text"
            className="tag-input__field"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={showAddButton ? undefined : commitDraft}
            placeholder={tags.length === 0 ? placeholder : 'Type & press Enter…'}
          />
        </div>
        {showAddButton ? (
          <button
            type="button"
            className="btn-secondary"
            onClick={commitDraft}
          >
            <Plus size={14} strokeWidth={2} aria-hidden="true" />
            Add
          </button>
        ) : null}
      </div>
    </div>
  );
}
