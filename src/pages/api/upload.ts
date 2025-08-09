import { NextApiRequest, NextApiResponse } from 'next'
import { uploadToIPFS, pinIPFSHash } from '@/lib/blockfrost'
import formidable from 'formidable'
import fs from 'fs'

export const config = {
  api: {
    bodyParser: false,
  },
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const form = formidable({
      maxFileSize: 100 * 1024 * 1024, // 100MB
      keepExtensions: true,
    })

    const [fields, files] = await form.parse(req)
    const file = Array.isArray(files.file) ? files.file[0] : files.file
    const ipfsApiKey = Array.isArray(fields.ipfsApiKey) ? fields.ipfsApiKey[0] : fields.ipfsApiKey

    if (!file) {
      return res.status(400).json({ error: 'No file provided' })
    }

    if (!file.mimetype?.startsWith('image/')) {
      return res.status(400).json({ error: 'File must be an image' })
    }

    if (!ipfsApiKey) {
      return res.status(400).json({ error: 'IPFS API key is required' })
    }

    const fileBuffer = fs.readFileSync(file.filepath)
    const fileBlob = new Blob([fileBuffer], { type: file.mimetype })
    const fileObject = new File([fileBlob], file.originalFilename || 'image', {
      type: file.mimetype
    })

    const uploadResult = await uploadToIPFS(fileObject, ipfsApiKey)
    await pinIPFSHash(uploadResult.ipfs_hash, ipfsApiKey)

    fs.unlinkSync(file.filepath)

    res.status(200).json({
      success: true,
      ipfsHash: uploadResult.ipfs_hash,
      url: `ipfs://${uploadResult.ipfs_hash}`,
      size: uploadResult.size
    })
  } catch (error) {
    console.error('Upload error:', error)
    res.status(500).json({ 
      error: 'Upload failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}