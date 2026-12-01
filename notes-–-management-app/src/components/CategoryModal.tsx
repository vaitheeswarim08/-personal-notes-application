import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Category } from '../types';

const PRESET_COLORS = [
  '#6C47E0',
  '#2563EB',
  '#EA580C',
  '#D97706',
  '#16A34A',
  '#DB2777',
  '#0D9488',
  '#4F46E5',
];

interface CategoryModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, name: string, color: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function CategoryModal({
  open,
  categories,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CategoryModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6C47E0');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setName('');
    setColor('#6C47E0');
    setEditingId(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      if (editingId) {
        await onUpdate(editingId, name.trim(), color);
      } else {
        await onCreate(name.trim(), color);
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setColor(cat.color);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="category-modal-title" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            Manage Categories
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="text"
              className="form-input"
              placeholder={editingId ? 'Rename category...' : 'New category name...'}
              value={name}
              maxLength={32}
              onChange={(e) => setName(e.target.value)}
              aria-label="Category name"
            />
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Pick custom category color"
              style={{
                width: '44px',
                height: '40px',
                padding: '2px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface)',
                cursor: 'pointer',
              }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!name.trim() || submitting}>
              {editingId ? 'Update' : (
                <>
                  <Plus size={15} />
                  Add
                </>
              )}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                aria-label={`Select color ${preset}`}
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '6px',
                  backgroundColor: preset,
                  border: color.toUpperCase() === preset.toUpperCase() ? '2px solid var(--text-heading)' : '1px solid transparent',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
          {categories.map((cat) => (
            <div key={cat.id} className="category-manager-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '4px',
                    backgroundColor: cat.color,
                    display: 'inline-block',
                  }}
                />
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{cat.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => startEdit(cat)}
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil size={15} />
                </button>
                {cat.name !== 'General' && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDelete(cat.id)}
                    aria-label={`Delete ${cat.name}`}
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
