'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import ClothingCard from './ClothingCard'
import { uploadClothingPhoto } from '@/lib/supabase/storage'

// Accepted image types - we're strict here intentionally.
// HEIC is common from iPhones but Claude Vision handles JPEG/PNG/WEBP best.
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB — generous but prevents huge RAW files

export default function WardrobeUploader({ userId, tripId }) {
  const [isDragging, setIsDragging] = useState(false)
  const [items, setItems] = useState([])
  const [uploading, setUploading] = useState([])
  const [error, setError] = useState(null)
  const [loadingExisting, setLoadingExisting] = useState(true)
  const fileInputRef = useRef(null)

  // ─── Fetch Existing Items on Mount ──────────────────────────────────────────
  useEffect(() => {
    async function fetchExistingItems() {
      const supabase = createClient()

      let query = supabase
        .from('clothing_items')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (tripId) {
        query = query.eq('trip_id', tripId)
      }

      const { data, error } = await query

      if (error) {
        console.error('Failed to load existing items:', error)
        setError('Failed to load your wardrobe. Please refresh.')
      } else {
        setItems(data || [])
      }

      setLoadingExisting(false)
    }

    fetchExistingItems()
  }, [userId, tripId])

  // ─── File Validation ────────────────────────────────────────────────────────
  // Validate before uploading — better to fail fast with a clear message
  // than let a bad file reach Supabase or Claude
  function validateFile(file) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return 'Only JPEG, PNG, and WEBP images are supported'
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'Image must be under 10MB'
    }
    return null // null = valid
  }

  // ─── Core Upload + Tag Pipeline ─────────────────────────────────────────────
  // This is the heart of the component. For each file:
  // 1. Show a loading card immediately (good UX — instant feedback)
  // 2. Upload to Supabase storage
  // 3. Call /api/tag-clothing (Agent 1) with the photo URL
  // 4. Replace the loading card with the real tagged card
  async function processFile(file) {
    const validationError = validateFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    // Generate a temporary ID to track this upload in the UI
    // We need this before we have a real DB id
    const tempId = `temp-${Date.now()}-${Math.random()}`

    // Add a "loading" placeholder card immediately
    // Users see something happening right away — no mystery
    setUploading(prev => [...prev, { tempId, fileName: file.name }])
    setError(null)

    try {
      // Step 1: Upload photo to Supabase Storage
      const { filePath, publicUrl } = await uploadClothingPhoto(file, userId)

      // Step 2: Send to Agent 1 for tagging
      // We pass the publicUrl so Claude can fetch and analyse the image
      const response = await fetch('/api/tag-clothing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          photoUrl: publicUrl, 
          filePath,
          userId,
          tripId
        })
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || 'Tagging failed')
      }

      const taggedItem = await response.json()

      // Step 3: Remove from uploading, add to items
      setUploading(prev => prev.filter(u => u.tempId !== tempId))
      setItems(prev => [taggedItem, ...prev]) // newest first

    } catch (err) {
      setUploading(prev => prev.filter(u => u.tempId !== tempId))
      setError(`Failed to process ${file.name}: ${err.message}`)
    }
  }

  // Process multiple files — we do them concurrently with Promise.all
  // so uploading 5 photos doesn't take 5x as long
  async function processFiles(files) {
    const fileArray = Array.from(files)
    await Promise.all(fileArray.map(processFile))
  }

  // ─── Drag & Drop Handlers ───────────────────────────────────────────────────
  // Why separate onDragEnter/onDragLeave vs just onDragOver?
  // Because dragover fires continuously as mouse moves — expensive.
  // We only need to toggle the visual state on enter/leave.

  const handleDragEnter = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    // Only set false if leaving the drop zone entirely
    // (not just moving between child elements)
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false)
    }
  }, [])

  const handleDragOver = useCallback((e) => {
    e.preventDefault() // Required to allow drop
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files.length > 0) processFiles(files)
  }, [])

  // ─── Click to Browse ────────────────────────────────────────────────────────
  const handleClick = () => fileInputRef.current?.click()

  const handleFileInput = (e) => {
    if (e.target.files?.length > 0) {
      processFiles(e.target.files)
      // Reset input so same file can be re-uploaded if needed
      e.target.value = ''
    }
  }

  // ─── Item Update (for user corrections in ClothingCard) ─────────────────────
  function handleItemUpdate(updatedItem) {
    setItems(prev => prev.map(item => 
      item.id === updatedItem.id ? updatedItem : item
    ))
  }

  function handleItemDelete(deletedId) {
    setItems(prev => prev.filter(item => item.id !== deletedId))
  }

  const totalItems = items.length + uploading.length

  return (
    <div className="uploader-container">

      {/* ── Header ── */}
      <div className="uploader-header">
        <h2>Your Packing Candidates</h2>
        <p>
          Upload photos of items you're considering. 
          Our AI will analyse each piece and build your wardrobe.
        </p>
        {totalItems > 0 && (
          <span className="item-count">{items.length} item{items.length !== 1 ? 's' : ''} ready</span>
        )}
      </div>

      {/* ── Drop Zone ── */}
      <div
        className={`drop-zone ${isDragging ? 'dragging' : ''}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        aria-label="Upload clothing photos"
        onKeyDown={(e) => e.key === 'Enter' && handleClick()}
      >
        {/* Hidden file input — we trigger it via the visible drop zone */}
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          multiple
          onChange={handleFileInput}
          style={{ display: 'none' }}
          aria-hidden="true"
        />

        <div className="drop-zone-content">
          <div className={`drop-icon ${isDragging ? 'bounce' : ''}`}>
            {isDragging ? '✦' : '↑'}
          </div>
          <p className="drop-primary">
            {isDragging ? 'Release to upload' : 'Drop photos here'}
          </p>
          <p className="drop-secondary">
            or <span className="drop-link">browse your files</span>
          </p>
          <p className="drop-hint">JPEG, PNG or WEBP · Max 10MB each</p>
        </div>
      </div>

      {/* ── Error Message ── */}
      {error && (
        <div className="error-banner" role="alert">
          <span>⚠ {error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error">✕</button>
        </div>
      )}

      {/* ── Initial Loading State ── */}
      {loadingExisting && (
        <div className="items-grid" style={{ marginTop: '2rem' }}>
          {[1,2,3].map(n => (
            <div key={n} className="card-skeleton">
              <div className="skeleton-image shimmer" />
              <div className="skeleton-body">
                <div className="skeleton-line shimmer" style={{ width: '60%' }} />
                <div className="skeleton-line shimmer" style={{ width: '40%' }} />
                <div className="skeleton-line shimmer" style={{ width: '80%' }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Empty State ── */}
      {!loadingExisting && totalItems === 0 && (
        <div className="empty-state">
          <p>No items yet — drop your first photo above to get started.</p>
        </div>
      )}

      {/* ── Items Grid ── */}
      {!loadingExisting && totalItems > 0 && (
        <div className="items-grid">

          {/* Loading skeleton cards for in-progress uploads */}
          {uploading.map(({ tempId, fileName }) => (
            <div key={tempId} className="card-skeleton">
              <div className="skeleton-image shimmer" />
              <div className="skeleton-body">
                <div className="skeleton-line shimmer" style={{ width: '60%' }} />
                <div className="skeleton-line shimmer" style={{ width: '40%' }} />
                <div className="skeleton-line shimmer" style={{ width: '80%' }} />
              </div>
              <p className="skeleton-label">Analysing {fileName}…</p>
            </div>
          ))}

          {/* Real tagged items */}
          {items.map(item => (
            <ClothingCard
              key={item.id}
              item={item}
              onUpdate={handleItemUpdate}
              onDelete={handleItemDelete}
            />
          ))}
        </div>
      )}

      <style jsx>{`
        .uploader-container {
          max-width: 900px;
          margin: 0 auto;
          padding: 2rem;
        }

        /* ── Header ── */
        .uploader-header {
          margin-bottom: 2rem;
        }
        .uploader-header h2 {
          font-size: 2rem;
          font-weight: 600;
          color: var(--ink);
          margin-bottom: 0.5rem;
        }
        .uploader-header p {
          color: var(--ink-muted);
          font-size: 0.95rem;
          line-height: 1.6;
        }
        .item-count {
          display: inline-block;
          margin-top: 0.75rem;
          padding: 0.25rem 0.75rem;
          background: var(--clay);
          color: white;
          border-radius: 999px;
          font-size: 0.8rem;
          font-weight: 500;
          letter-spacing: 0.02em;
        }

        /* ── Drop Zone ── */
        .drop-zone {
          border: 1.5px dashed var(--clay);
          border-radius: 16px;
          padding: 3rem 2rem;
          text-align: center;
          cursor: pointer;
          background: var(--white);
          transition: all 0.2s ease;
          position: relative;
          overflow: hidden;
        }
        .drop-zone::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse at center, rgba(196,149,106,0.06) 0%, transparent 70%);
          pointer-events: none;
        }
        .drop-zone:hover,
        .drop-zone:focus-visible {
          border-color: var(--clay-dark);
          background: var(--sand-dark);
          outline: none;
        }
        .drop-zone.dragging {
          border-color: var(--clay-dark);
          border-style: solid;
          background: var(--sand-dark);
          transform: scale(1.01);
        }

        .drop-zone-content {
          position: relative;
          z-index: 1;
        }
        .drop-icon {
          font-size: 2rem;
          color: var(--clay);
          margin-bottom: 1rem;
          display: block;
          transition: transform 0.3s ease;
        }
        .drop-icon.bounce {
          animation: bounce 0.6s ease infinite alternate;
        }
        @keyframes bounce {
          from { transform: translateY(0); }
          to { transform: translateY(-8px); }
        }
        .drop-primary {
          font-family: 'Playfair Display', serif;
          font-size: 1.2rem;
          color: var(--ink);
          margin-bottom: 0.3rem;
        }
        .drop-secondary {
          color: var(--ink-muted);
          font-size: 0.9rem;
          margin-bottom: 0.5rem;
        }
        .drop-link {
          color: var(--clay);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .drop-hint {
          font-size: 0.78rem;
          color: var(--ink-muted);
          opacity: 0.7;
          letter-spacing: 0.03em;
        }

        /* ── Error Banner ── */
        .error-banner {
          margin-top: 1rem;
          padding: 0.75rem 1rem;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          border-radius: 8px;
          color: var(--error);
          font-size: 0.875rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .error-banner button {
          background: none;
          border: none;
          color: var(--error);
          cursor: pointer;
          font-size: 0.875rem;
          opacity: 0.7;
          padding: 0 0.25rem;
        }
        .error-banner button:hover { opacity: 1; }

        /* ── Items Grid ── */
        .items-grid {
          margin-top: 2rem;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
          gap: 1.25rem;
        }

        /* ── Empty State ── */
        .empty-state {
          margin-top: 2rem;
          text-align: center;
          padding: 3rem;
          color: var(--ink-muted);
          font-size: 0.9rem;
          border: 1.5px dashed var(--sand-dark);
          border-radius: 12px;
        }

        /* ── Skeleton Loading Card ── */
        .card-skeleton {
          background: var(--white);
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid var(--sand-dark);
        }
        .skeleton-image {
          width: 100%;
          aspect-ratio: 3/4;
          background: var(--sand-dark);
        }
        .skeleton-body {
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .skeleton-line {
          height: 12px;
          border-radius: 6px;
          background: var(--sand-dark);
        }
        .skeleton-label {
          padding: 0 1rem 1rem;
          font-size: 0.75rem;
          color: var(--ink-muted);
          text-align: center;
        }

        /* Shimmer animation for skeleton */
        .shimmer {
          background: linear-gradient(
            90deg,
            var(--sand-dark) 25%,
            var(--sand) 50%,
            var(--sand-dark) 75%
          );
          background-size: 200% 100%;
          animation: shimmer 1.4s ease infinite;
        }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  )
}