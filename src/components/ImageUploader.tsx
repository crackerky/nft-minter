'use client'

import { useState, useCallback } from 'react'
import ManualIPFSInput from './ManualIPFSInput'
import { formatBytes } from '@/lib/utils'
import { MAX_FILE_SIZE } from '@/lib/constants'
import { toast } from 'react-hot-toast'

interface ImageUploaderProps {
  onImageSelect: (file: File) => void
  onManualIPFS?: (url: string) => void
  selectedImage?: File
  selectedIPFS?: string
  className?: string
}

export default function ImageUploader({ onImageSelect, onManualIPFS, selectedImage, selectedIPFS, className = '' }: ImageUploaderProps) {
  const [dragActive, setDragActive] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return

    const file = files[0]
    
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error(`File size must be less than ${formatBytes(MAX_FILE_SIZE)}`)
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      setPreview(e.target?.result as string)
    }
    reader.readAsDataURL(file)

    onImageSelect(file)
  }, [onImageSelect])

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    handleFiles(e.dataTransfer.files)
  }, [handleFiles])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    handleFiles(e.target.files)
  }, [handleFiles])

  const clearImage = () => {
    setPreview(null)
    onImageSelect(null as any)
  }

  const handleManualIPFS = (url: string) => {
    if (onManualIPFS) {
      onManualIPFS(url)
      toast.success('IPFS URL set successfully')
    }
  }

  return (
    <div className={`${className}`}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        NFT Image
      </label>
      
      {selectedIPFS ? (
        <div className="relative">
          <div className="w-full h-64 bg-gray-100 rounded-lg border-2 border-gray-300 flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl text-gray-400 mb-2">🖼️</div>
              <p className="text-sm text-gray-600">IPFS Image</p>
              <p className="text-xs text-gray-500 mt-1 break-all">{selectedIPFS}</p>
            </div>
          </div>
          <button
            onClick={() => onManualIPFS && onManualIPFS('')}
            className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 transition-colors"
          >
            ✕
          </button>
        </div>
      ) : preview ? (
        <div className="relative">
          <img 
            src={preview} 
            alt="NFT Preview" 
            className="w-full h-64 object-cover rounded-lg border-2 border-gray-300"
          />
          <button
            onClick={clearImage}
            className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 transition-colors"
          >
            ✕
          </button>
          {selectedImage && (
            <div className="mt-2 text-sm text-gray-600">
              {selectedImage.name} ({formatBytes(selectedImage.size)})
            </div>
          )}
        </div>
      ) : (
        <div
          className={`relative border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
            dragActive 
              ? 'border-blue-400 bg-blue-50' 
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept="image/*"
            onChange={handleChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          
          <div className="space-y-2">
            <div className="mx-auto w-12 h-12 text-gray-400">
              <svg
                className="w-full h-full"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>
            
            <div>
              <p className="text-gray-600">
                <span className="font-medium text-blue-600">Click to upload</span> or drag and drop
              </p>
              <p className="text-sm text-gray-500">
                PNG, JPG, GIF up to {formatBytes(MAX_FILE_SIZE)}
              </p>
            </div>
          </div>
        </div>
      )}

      {!preview && !selectedIPFS && onManualIPFS && (
        <div className="mt-4">
          <div className="text-center text-gray-500 text-sm mb-4">
            - OR -
          </div>
          <ManualIPFSInput onIPFSUrlSubmit={handleManualIPFS} />
        </div>
      )}
    </div>
  )
}