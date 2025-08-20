import { NextApiRequest, NextApiResponse } from 'next'

// Koios API を直接使用（サーバーサイド、APIキー不要）
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

interface UTxO {
  tx_hash: string
  tx_index: number
  value: string
}

interface KoiosBalanceResponse {
  balance: string
  utxos: UTxO[]
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { walletAddress } = req.body

    if (!walletAddress || typeof walletAddress !== 'string') {
      return res.status(400).json({ error: 'Wallet address is required' })
    }

    // Koios API でウォレット残高を取得
    const balanceResponse = await fetch(`${KOIOS_BASE_URL}/address_info`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        _addresses: [walletAddress]
      })
    })

    if (!balanceResponse.ok) {
      throw new Error(`Koios API error: ${balanceResponse.status}`)
    }

    const balanceData = await balanceResponse.json()
    
    if (!balanceData || balanceData.length === 0) {
      return res.status(404).json({ error: 'Address not found' })
    }

    const addressInfo = balanceData[0]
    const balanceLovelace = addressInfo.balance || '0'
    const balanceAda = (parseInt(balanceLovelace) / 1000000).toFixed(6)

    // UTxOs の取得
    const utxoResponse = await fetch(`${KOIOS_BASE_URL}/address_utxos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        _addresses: [walletAddress]
      })
    })

    let utxos = []
    if (utxoResponse.ok) {
      const utxoData = await utxoResponse.json()
      utxos = utxoData || []
    }

    res.status(200).json({
      success: true,
      address: walletAddress,
      balance: balanceAda,
      balanceLovelace,
      utxos,
      source: 'koios'
    })

  } catch (error) {
    console.error('Wallet balance error:', error)
    res.status(500).json({ 
      error: 'Failed to get wallet balance',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}