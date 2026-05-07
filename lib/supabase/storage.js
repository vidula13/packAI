import { createClient } from './client'

export async function uploadClothingPhoto(file, userId) {
  const supabase = createClient()
  
  // Generate a unique filename to prevent collisions
  // e.g. "abc-123/1704067200000-shirt.jpg"
  const fileExt = file.name.split('.').pop()
  const fileName = `${Date.now()}.${fileExt}`
  const filePath = `${userId}/${fileName}`  // ← the folder structure that matches our policy

  const { data, error } = await supabase.storage
    .from('clothing-photos')
    .upload(filePath, file, {
      cacheControl: '3600',  // browser caches for 1 hour
      upsert: false          // don't overwrite if file exists
    })

  if (error) throw error

  // Get the permanent public URL
  const { data: { publicUrl } } = supabase.storage
    .from('clothing-photos')
    .getPublicUrl(filePath)

  return { filePath, publicUrl }
}

export async function deleteClothingPhoto(filePath) {
  const supabase = createClient()
  
  const { error } = await supabase.storage
    .from('clothing-photos')
    .remove([filePath])

  if (error) throw error
}