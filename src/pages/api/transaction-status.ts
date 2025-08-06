import { NextApiRequest, NextApiResponse } from 'next'
import { blockfrost } from '@/lib/blockfrost'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { txHash } = req.query

  if (!txHash || typeof txHash !== 'string') {
    return res.status(400).json({ error: 'Transaction hash is required' })
  }

  try {
    const tx = await blockfrost.txs(txHash)
    
    const currentEpoch = await blockfrost.epochsLatest()
    const confirmations = currentEpoch.epoch - tx.block_epoch + 1

    res.status(200).json({
      confirmed: tx.valid_contract,
      failed: !tx.valid_contract,
      confirmations: Math.max(0, confirmations),
      blockHeight: tx.block_height,
      epoch: tx.block_epoch,
      fees: tx.fees,
      size: tx.size
    })
  } catch (error: any) {
    if (error.status_code === 404) {
      res.status(200).json({
        confirmed: false,
        failed: false,
        confirmations: 0,
        message: 'Transaction not found or still pending'
      })
    } else {
      console.error('Transaction status error:', error)
      res.status(500).json({ 
        error: 'Failed to check transaction status',
        message: error.message || 'Unknown error'
      })
    }
  }
}