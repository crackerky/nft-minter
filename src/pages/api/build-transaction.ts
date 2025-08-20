import { NextApiRequest, NextApiResponse } from 'next'

// Koios API を使用してトランザクション構築用データを取得
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { 
      walletAddress, 
      nftMetadata, 
      nftCount 
    } = req.body

    if (!walletAddress || !nftMetadata || !nftCount) {
      return res.status(400).json({ 
        error: 'Missing required fields: walletAddress, nftMetadata, nftCount' 
      })
    }

    // プロトコルパラメータの取得
    const paramsResponse = await fetch(`${KOIOS_BASE_URL}/epoch_params?_epoch_no=latest`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    })

    if (!paramsResponse.ok) {
      throw new Error(`Failed to get protocol parameters: ${paramsResponse.status}`)
    }

    const paramsData = await paramsResponse.json()
    const protocolParams = paramsData[0] || {}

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

    if (!utxoResponse.ok) {
      throw new Error(`Failed to get UTxOs: ${utxoResponse.status}`)
    }

    const utxos = await utxoResponse.json()

    // 基本手数料計算（簡易版）
    const baseFee = 0.17 // ADA
    const utxoFee = 0.3 // ADA  
    const metadataFee = nftCount * 0.02 // ADA per NFT
    const totalFeeAda = baseFee + utxoFee + metadataFee
    const totalFeeLovelace = Math.floor(totalFeeAda * 1000000)

    // トランザクション構築に必要なデータを返す
    res.status(200).json({
      success: true,
      protocolParams: {
        minFeeA: protocolParams.min_fee_a || 44,
        minFeeB: protocolParams.min_fee_b || 155381,
        maxTxSize: protocolParams.max_tx_size || 16384,
        utxoCostPerWord: protocolParams.utxo_cost_per_word || 4310,
        minUTxO: protocolParams.min_utxo_value || 1000000,
        poolDeposit: protocolParams.pool_deposit || 500000000,
        keyDeposit: protocolParams.key_deposit || 2000000
      },
      utxos,
      estimatedFee: {
        ada: totalFeeAda,
        lovelace: totalFeeLovelace
      },
      buildInstructions: {
        message: 'Use this data to build transaction on client side',
        note: 'Client should sign the transaction and submit via /api/submit-transaction'
      }
    })

  } catch (error) {
    console.error('Build transaction error:', error)
    res.status(500).json({ 
      error: 'Failed to build transaction',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}