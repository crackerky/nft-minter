import { NextApiRequest, NextApiResponse } from 'next'

// Koios API を使用してトランザクション送信
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { signedTransaction } = req.body

    if (!signedTransaction || typeof signedTransaction !== 'string') {
      return res.status(400).json({ error: 'Signed transaction is required' })
    }

    // Koios API でトランザクション送信
    const submitResponse = await fetch(`${KOIOS_BASE_URL}/submittx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/cbor',
        'Accept': 'application/json'
      },
      body: signedTransaction
    })

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text()
      throw new Error(`Transaction submission failed: ${submitResponse.status} - ${errorText}`)
    }

    const result = await submitResponse.json()
    
    // Koios は通常 txHash を返すはず
    const txHash = result.tx_hash || result.txHash || result

    res.status(200).json({
      success: true,
      txHash,
      message: 'Transaction submitted successfully',
      explorer: `https://cardanoscan.io/transaction/${txHash}`
    })

  } catch (error) {
    console.error('Submit transaction error:', error)
    res.status(500).json({ 
      error: 'Failed to submit transaction',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}