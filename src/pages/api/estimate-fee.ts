import { NextApiRequest, NextApiResponse } from 'next'
import { calculateMintFee } from '@/lib/utils'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { nftCount } = req.body

    if (!nftCount || typeof nftCount !== 'number' || nftCount < 1) {
      return res.status(400).json({ error: 'Invalid NFT count' })
    }

    const estimatedFee = calculateMintFee(nftCount)
    
    const feeBreakdown = {
      baseFee: 0.17,
      utxoFee: 0.3,
      metadataFee: nftCount * 0.02,
      total: estimatedFee
    }

    const costPerNFT = estimatedFee / nftCount

    res.status(200).json({
      success: true,
      nftCount,
      estimatedFee,
      costPerNFT,
      feeBreakdown,
      currency: 'ADA'
    })
  } catch (error) {
    console.error('Fee estimation error:', error)
    res.status(500).json({ 
      error: 'Fee estimation failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}