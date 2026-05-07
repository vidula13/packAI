'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { deleteClothingPhoto } from '@/lib/supabase/storage'

// Maps formality values to readable labels + colours
const FORMALITY_STYLES = {
  'casual':       { label: 'Casual',       bg: '#EDF7ED', color: '#4A7C59' },
  'smart-casual': { label: 'Smart Casual', bg: '#FFF8ED', color: '#A67850' },
  'formal':       { label: 'Formal',       bg: '#EEF2FF', color: '#4F46E5' },
}

// Activity emoji map — purely cosmetic but makes the card scannable at a glance
const ACTIVITY_EMOJI = {
  beach:       '🏖',
  dinner:      '🍽',
  sightseeing: '🗺',
  snorkelling: '🤿',
  hiking:      '🥾',
  pool:        '🏊',
  shopping:    '🛍',
  nightlife:   '🌙',
}

// Maps Claude's descriptive color names → valid CSS color values.
// CSS named colors have no spaces and don't include fashion terms like
// "burgundy" or "cobalt". This map covers the most common ones Claude returns.
// Falls back to the raw string — if CSS happens to know it, great; if not,
// the dot just renders as a neutral grey rather than breaking anything.
const COLOR_MAP = {
  // Reds
  'red': '#E53E3E', 'deep red': '#9B1C1C', 'dark red': '#7B1C1C',
  'crimson': '#DC143C', 'scarlet': '#FF2400', 'burgundy': '#800020',
  'wine': '#722F37', 'maroon': '#800000', 'rose': '#FF007F',
  // Pinks
  'pink': '#FFC0CB', 'hot pink': '#FF69B4', 'light pink': '#FFB6C1', 'pale pink': '#FADADD',
  'blush': '#DE5D83', 'dusty pink': '#DCAE96', 'mauve': '#E0B0FF',
  // Oranges
  'orange': '#FF7F00', 'burnt orange': '#CC5500', 'coral': '#FF6B6B',
  'peach': '#FFCBA4', 'rust': '#B7410E', 'terracotta': '#C66A4A',
  // Yellows
  'yellow': '#FFD700', 'mustard': '#FFDB58', 'gold': '#FFD700',
  'cream': '#FFFDD0', 'ivory': '#FFFFF0', 'lemon': '#FFF44F',
  // Greens
  'green': '#38A169', 'dark green': '#1A5C38', 'olive': '#808000',
  'khaki': '#C3B091', 'sage': '#BCB88A', 'mint': '#98FF98',
  'forest green': '#228B22', 'emerald': '#50C878', 'lime': '#32CD32',
  'army green': '#4B5320',
  // Blues
  'blue': '#3182CE', 'light blue': '#ADD8E6', 'sky blue': '#87CEEB',
  'navy': '#001F5B', 'navy blue': '#001F5B', 'cobalt': '#0047AB',
  'cobalt blue': '#0047AB', 'royal blue': '#4169E1', 'baby blue': '#89CFF0',
  'denim': '#1560BD', 'steel blue': '#4682B4', 'powder blue': '#B0E0E6',
  'midnight blue': '#191970', 'teal': '#008080', 'turquoise': '#40E0D0',
  'aqua': '#00FFFF', 'cyan': '#00BCD4',
  // Purples
  'purple': '#805AD5', 'lavender': '#E6E6FA', 'violet': '#EE82EE',
  'lilac': '#C8A2C8', 'plum': '#DDA0DD', 'indigo': '#4B0082',
  // Neutrals
  'white': '#FFFFFF', 'off white': '#FAF9F6', 'off-white': '#FAF9F6',
  'black': '#1A1A1A', 'grey': '#718096', 'gray': '#718096',
  'light grey': '#D3D3D3', 'light gray': '#D3D3D3',
  'dark grey': '#4A5568', 'dark gray': '#4A5568', 'charcoal': '#36454F',
  'beige': '#F5F0DC', 'tan': '#D2B48C', 'camel': '#C19A6B',
  'taupe': '#483C32', 'sand': '#C2B280', 'nude': '#E8CEBF',
  'brown': '#8B4513', 'chocolate': '#7B3F00', 'coffee': '#6F4E37',
  'mocha': '#967969',
  // Metallics
  'silver': '#C0C0C0', 'metallic': '#AAA9AD', 'bronze': '#CD7F32',
}

// Determines if a hex color is light enough to need dark text
// Uses perceived luminance formula (not just average RGB)
function isLightColor(hex) {
  const clean = hex.replace('#', '')
  if (clean.length < 6) return true // default to dark text for safety
  const r = parseInt(clean.slice(0,2), 16)
  const g = parseInt(clean.slice(2,4), 16)
  const b = parseInt(clean.slice(4,6), 16)
  // Perceived luminance — human eyes are most sensitive to green
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.55
}

function resolveColor(colorName) {
  const key = colorName.toLowerCase().trim()
  // Check our map first
  if (COLOR_MAP[key]) return COLOR_MAP[key]
  // Try removing spaces (CSS knows "lightblue" but not "light blue")
  const noSpaces = key.replace(/\s+/g, '')
  if (COLOR_MAP[noSpaces]) return COLOR_MAP[noSpaces]
  // Try CSS directly by testing it in a temporary element
  // If CSS doesn't know the color, it defaults to black (rgb(0,0,0))
  // We can detect that and fall back to a neutral instead of transparent
  if (typeof document !== 'undefined') {
    const el = document.createElement('div')
    el.style.color = key
    document.body.appendChild(el)
    const computed = getComputedStyle(el).color
    document.body.removeChild(el)
    // If CSS parsed it successfully it won't be empty
    if (computed && computed !== 'rgb(0, 0, 0)') return key
  }
  // Unknown color — return a neutral sand tone so chip is always visible
  return '#D4C4B0'
}

export default function ClothingCard({ item, onUpdate, onDelete }) {
  const [isEditing, setIsEditing] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showFullDesc, setShowFullDesc] = useState(false)
  const [editData, setEditData] = useState({
    clothing_type: item.clothing_type,
    formality: item.formality,
    colors: item.colors?.join(', ') || '',
    suitable_activities: item.suitable_activities || [],
    ai_description: item.ai_description || '',
  })

  const formalityStyle = FORMALITY_STYLES[item.formality] || FORMALITY_STYLES['casual']

  // ─── Save User Corrections ─────────────────────────────────────────────────
  // When a user corrects a tag, we save it to Supabase and set user_verified = true
  // This is important data — it tells us where Claude made mistakes
  async function handleSave() {
    const supabase = createClient()

    const updates = {
      clothing_type: editData.clothing_type,
      formality: editData.formality,
      colors: editData.colors.split(',').map(c => c.trim()).filter(Boolean),
      suitable_activities: editData.suitable_activities,
      ai_description: editData.ai_description,
      user_verified: true,
    }

    const { data, error } = await supabase
      .from('clothing_items')
      .update(updates)
      .eq('id', item.id)
      .select()
      .single()

    if (!error && data) {
      onUpdate(data)
      setIsEditing(false)
    }
  }

  // ─── Delete Item ───────────────────────────────────────────────────────────
  // We need to delete BOTH the storage file AND the DB row.
  // Order matters: delete storage first. If DB delete fails after,
  // at least there's no orphaned file costing storage money.
  async function handleDelete() {
    if (!confirm('Remove this item from your wardrobe?')) return
    setIsDeleting(true)

    try {
      // 1. Delete from Supabase Storage
      await deleteClothingPhoto(item.photo_path)

      // 2. Delete from database
      const supabase = createClient()
      await supabase.from('clothing_items').delete().eq('id', item.id)

      onDelete(item.id)
    } catch (err) {
      console.error('Delete failed:', err)
      setIsDeleting(false)
    }
  }

  // ─── Toggle Activity ───────────────────────────────────────────────────────
  function toggleActivity(activity) {
    setEditData(prev => ({
      ...prev,
      suitable_activities: prev.suitable_activities.includes(activity)
        ? prev.suitable_activities.filter(a => a !== activity)
        : [...prev.suitable_activities, activity]
    }))
  }

  return (
    <div className={`card ${isDeleting ? 'deleting' : ''}`}>

      {/* ── Photo ── */}
      <div className="card-image-wrap">
        <img
          src={item.photo_url}
          alt={item.clothing_type || 'Clothing item'}
          className="card-image"
          loading="lazy"
        />

        {/* Verified badge — shows when user has manually confirmed tags */}
        {item.user_verified && (
          <span className="verified-badge" title="You've verified these tags">✓</span>
        )}

        {/* Delete button */}
        <button
          className="delete-btn"
          onClick={handleDelete}
          disabled={isDeleting}
          aria-label="Remove item"
        >
          {isDeleting ? '…' : '✕'}
        </button>
      </div>

      {/* ── Card Body ── */}
      <div className="card-body">

        {isEditing ? (
          /* ── Edit Mode ── */
          <div className="edit-form">
            <label className="edit-label">Type</label>
            <input
              className="edit-input"
              value={editData.clothing_type}
              onChange={e => setEditData(prev => ({ ...prev, clothing_type: e.target.value }))}
              placeholder="e.g. dress, shirt, shorts"
            />

            <label className="edit-label">Colors</label>
            <input
              className="edit-input"
              value={editData.colors}
              onChange={e => setEditData(prev => ({ ...prev, colors: e.target.value }))}
              placeholder="e.g. blue, white"
            />

            <label className="edit-label">Formality</label>
            <select
              className="edit-select"
              value={editData.formality}
              onChange={e => setEditData(prev => ({ ...prev, formality: e.target.value }))}
            >
              <option value="casual">Casual</option>
              <option value="smart-casual">Smart Casual</option>
              <option value="formal">Formal</option>
            </select>

            <label className="edit-label">Activities</label>
            <div className="activity-toggles">
              {Object.keys(ACTIVITY_EMOJI).map(activity => (
                <button
                  key={activity}
                  className={`activity-toggle ${editData.suitable_activities.includes(activity) ? 'active' : ''}`}
                  onClick={() => toggleActivity(activity)}
                  type="button"
                >
                  {ACTIVITY_EMOJI[activity]} {activity}
                </button>
              ))}
            </div>

            <label className="edit-label">Description</label>
            <textarea
              className="edit-input edit-textarea"
              value={editData.ai_description}
              onChange={e => setEditData(prev => ({ ...prev, ai_description: e.target.value }))}
              placeholder="Describe this item and how it works in a travel wardrobe"
              rows={3}
            />

            <div className="edit-actions">
              <button className="btn-save" onClick={handleSave}>Save</button>
              <button className="btn-cancel" onClick={() => setIsEditing(false)}>Cancel</button>
            </div>
          </div>

        ) : (
          /* ── View Mode ── */
          <>
            <div className="card-top-row">
              <h3 className="item-type">
                {item.clothing_type || 'Unknown item'}
              </h3>
              <div className="card-actions">
                <button
                  className="edit-btn"
                  onClick={() => setIsEditing(true)}
                  aria-label="Edit tags"
                >
                  Edit
                </button>
                <button
                  className="delete-text-btn"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  aria-label="Delete item"
                >
                  {isDeleting ? '…' : 'Delete'}
                </button>
              </div>
            </div>

            {/* Colors — dot shows actual color, label shows the name */}
            {item.colors?.length > 0 && (
              <div className="colors-row">
                {item.colors.map(color => {
                  const resolved = resolveColor(color)
                  // Determine if the color is light so we can flip the text dark
                  // We do a simple luminance check by parsing the hex value
                  const isLight = isLightColor(resolved)
                  return (
                    <span
                      key={color}
                      className="color-chip"
                      style={{
                        background: resolved,
                        color: isLight ? '#3a3530' : '#ffffff',
                        borderColor: isLight ? 'rgba(0,0,0,0.15)' : 'transparent',
                      }}
                    >
                      {color}
                    </span>
                  )
                })}
              </div>
            )}

            {/* Formality badge */}
            <span
              className="formality-badge"
              style={{ background: formalityStyle.bg, color: formalityStyle.color }}
            >
              {formalityStyle.label}
            </span>

            {/* Activities */}
            {item.suitable_activities?.length > 0 && (
              <div className="activities-row">
                {item.suitable_activities.map(activity => (
                  <span key={activity} className="activity-chip">
                    {ACTIVITY_EMOJI[activity] || '•'} {activity}
                  </span>
                ))}
              </div>
            )}

            {/* Description — expandable via read more toggle */}
            {item.ai_description && (
              <div className="description-wrap">
                <p className={`ai-description ${showFullDesc ? 'expanded' : ''}`}>
                  {item.ai_description}
                </p>
                {item.ai_description.length > 80 && (
                  <button
                    className="desc-toggle"
                    onClick={() => setShowFullDesc(prev => !prev)}
                  >
                    {showFullDesc ? 'Show less ↑' : 'Read more ↓'}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <style jsx>{`
        .card {
          background: var(--white);
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid var(--sand-dark);
          transition: all 0.2s ease;
          display: flex;
          flex-direction: column;
        }
        .card:hover {
          box-shadow: 0 4px 20px rgba(28,25,23,0.08);
          transform: translateY(-2px);
        }
        .card.deleting {
          opacity: 0.5;
          pointer-events: none;
        }

        /* ── Image ── */
        .card-image-wrap {
          position: relative;
          aspect-ratio: 3/4;
          background: var(--sand);
          overflow: hidden;
        }
        .card-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .verified-badge {
          position: absolute;
          top: 8px;
          left: 8px;
          background: var(--success);
          color: white;
          border-radius: 999px;
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.7rem;
          font-weight: 600;
        }
        .delete-btn {
          position: absolute;
          top: 8px;
          right: 8px;
          background: rgba(28,25,23,0.6);
          color: white;
          border: none;
          border-radius: 999px;
          width: 26px;
          height: 26px;
          cursor: pointer;
          font-size: 0.75rem;
          opacity: 0;
          transition: opacity 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .card-image-wrap:hover .delete-btn { opacity: 1; }

        /* ── Body ── */
        .card-body {
          padding: 0.875rem;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .card-top-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .card-actions {
          display: flex;
          gap: 0.6rem;
          align-items: center;
          flex-shrink: 0;
        }
        .item-type {
          font-family: 'Playfair Display', serif;
          font-size: 1rem;
          font-weight: 600;
          color: var(--ink);
          text-transform: capitalize;
          line-height: 1.3;
        }
        .edit-btn {
          background: none;
          border: none;
          color: var(--clay);
          font-size: 0.78rem;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          text-decoration: underline;
          text-underline-offset: 2px;
          padding: 0;
        }
        .delete-text-btn {
          background: none;
          border: none;
          color: var(--error);
          font-size: 0.78rem;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          text-decoration: underline;
          text-underline-offset: 2px;
          padding: 0;
          opacity: 0.7;
          transition: opacity 0.15s;
        }
        .delete-text-btn:hover:not(:disabled) { opacity: 1; }
        .delete-text-btn:disabled { cursor: not-allowed; }

        /* ── Chips ── */
        .colors-row, .activities-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.3rem;
        }
        .color-chip {
          font-size: 0.72rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          text-transform: capitalize;
          display: inline-flex;
          align-items: center;
          border: 1px solid transparent;
          font-weight: 500;
          letter-spacing: 0.01em;
        }
        .formality-badge {
          font-size: 0.72rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          font-weight: 500;
          letter-spacing: 0.02em;
          align-self: flex-start;
        }
        .activity-chip {
          font-size: 0.72rem;
          background: var(--sand-dark);
          color: var(--ink);
          padding: 0.15rem 0.5rem;
          border-radius: 6px;
          text-transform: capitalize;
        }
        .description-wrap {
          margin-top: 0.25rem;
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
        }
        .ai-description {
          font-size: 0.75rem;
          color: var(--ink-muted);
          line-height: 1.5;
          font-style: italic;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          transition: all 0.2s ease;
        }
        .ai-description.expanded {
          display: block;
          overflow: visible;
          -webkit-line-clamp: unset;
        }
        .desc-toggle {
          background: none;
          border: none;
          color: var(--clay);
          font-size: 0.72rem;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          padding: 0;
          text-align: left;
          letter-spacing: 0.01em;
        }
        .desc-toggle:hover { opacity: 0.75; }

        /* ── Edit Form ── */
        .edit-form {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .edit-label {
          font-size: 0.72rem;
          color: var(--ink-muted);
          letter-spacing: 0.05em;
          text-transform: uppercase;
          font-weight: 500;
        }
        .edit-textarea {
          resize: vertical;
          min-height: 70px;
          line-height: 1.5;
        }
        .edit-input, .edit-select {
          width: 100%;
          padding: 0.4rem 0.6rem;
          border: 1px solid var(--sand-dark);
          border-radius: 6px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          background: var(--sand);
          color: var(--ink);
          outline: none;
          transition: border-color 0.15s;
        }
        .edit-input:focus, .edit-select:focus {
          border-color: var(--clay);
        }
        .activity-toggles {
          display: flex;
          flex-wrap: wrap;
          gap: 0.3rem;
        }
        .activity-toggle {
          font-size: 0.72rem;
          padding: 0.2rem 0.5rem;
          border-radius: 6px;
          border: 1px solid var(--sand-dark);
          background: var(--sand);
          color: var(--ink-muted);
          cursor: pointer;
          transition: all 0.15s;
          font-family: 'DM Sans', sans-serif;
          text-transform: capitalize;
        }
        .activity-toggle.active {
          background: var(--clay);
          border-color: var(--clay);
          color: white;
        }
        .edit-actions {
          display: flex;
          gap: 0.5rem;
          margin-top: 0.25rem;
        }
        .btn-save {
          flex: 1;
          padding: 0.4rem;
          background: var(--clay);
          color: white;
          border: none;
          border-radius: 6px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          cursor: pointer;
          font-weight: 500;
          transition: background 0.15s;
        }
        .btn-save:hover { background: var(--clay-dark); }
        .btn-cancel {
          flex: 1;
          padding: 0.4rem;
          background: transparent;
          color: var(--ink-muted);
          border: 1px solid var(--sand-dark);
          border-radius: 6px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          cursor: pointer;
          transition: all 0.15s;
        }
        .btn-cancel:hover { border-color: var(--ink-muted); }
      `}</style>
    </div>
  )
}