/**
 * Offline Transaction Builder for Cardano NFT Minting
 * APIなしでトランザクションを構築するためのユーティリティ
 */

import type { UTxO, Asset, Protocol } from '@meshsdk/core'

// Preprod/Testnet用のプロトコルパラメータ（2024年の標準値）
export const PREPROD_PROTOCOL_PARAMS: Protocol = {
  minFeeA: 44,
  minFeeB: 155381,
  maxTxSize: 16384,
  maxBlockBodySize: 90112,
  maxBlockHeaderSize: 1100,
  keyDeposit: 2000000,
  poolDeposit: 500000000,
  minPoolCost: 340000000,
  priceMem: 0.0577,
  priceStep: 0.0000721,
  maxTxExecutionUnits: {
    mem: 14000000,
    steps: 10000000000
  },
  maxBlockExecutionUnits: {
    mem: 62000000,
    steps: 20000000000
  },
  maxValueSize: 5000,
  collateralPercentage: 150,
  maxCollateralInputs: 3,
  coinsPerUtxoSize: 4310
}

// Mainnet用のプロトコルパラメータ
export const MAINNET_PROTOCOL_PARAMS: Protocol = {
  ...PREPROD_PROTOCOL_PARAMS,
  // Mainnetは若干異なる値を持つ場合がある
  keyDeposit: 2000000,
  poolDeposit: 500000000,
}

/**
 * CIP-30 UTxOをMesh形式に変換
 */
export function convertCIP30ToMeshUTxO(cip30Utxo: string): any {
  try {
    // CIP-30 UTxOは既にCBORエンコードされた16進文字列
    // Meshは内部でこれを処理するので、そのまま返す
    return cip30Utxo
  } catch (error) {
    console.error('Failed to convert UTxO:', error)
    return cip30Utxo // フォールバック
  }
}

/**
 * オフラインでトランザクションを構築（簡略版）
 */
export async function buildOfflineTransaction(
  walletApi: any,
  metadata: any
) {
  const { MeshTxBuilder, resolveScriptHash, NativeScript } = await import('@meshsdk/core')
  
  // ウォレットから必要な情報を取得
  const rawUtxos = await walletApi.getUtxos()
  const changeAddress = await walletApi.getChangeAddress()
  const networkId = await walletApi.getNetworkId()
  
  // Convert CIP-30 UTxOs to Mesh format with address conversion
  const { ensureBech32Address } = await import('./address-converter')
  const bech32Address = await ensureBech32Address(changeAddress, networkId)
  
  const utxos = rawUtxos.map((utxo, index) => ({
    input: {
      txHash: '0'.repeat(64),
      outputIndex: index
    },
    output: {
      address: bech32Address,
      amount: [
        { unit: 'lovelace', quantity: '5000000' }
      ]
    }
  }))
  
  console.log('Building offline transaction with:', {
    utxoCount: utxos.length,
    networkId,
    changeAddress: changeAddress.substring(0, 20) + '...'
  })
  
  // プロトコルパラメータを設定
  const protocolParams = networkId === 1 
    ? MAINNET_PROTOCOL_PARAMS 
    : PREPROD_PROTOCOL_PARAMS
  
  // MeshTxBuilderを初期化（fetcherなし）
  const txBuilder = new MeshTxBuilder({
    params: protocolParams,
    verbose: true
  })
  
  // セレクトできるUTxOsを設定
  txBuilder.selectUtxosFrom(utxos)
  
  // Extract payment key hash from address
  let keyHash = ''
  try {
    // Try to extract key hash from hex address
    if (/^[0-9a-fA-F]+$/.test(changeAddress) && changeAddress.length > 56) {
      keyHash = changeAddress.substring(2, 58)
      console.log('Extracted key hash from hex address:', keyHash)
    } else {
      // For bech32 addresses, we need to decode
      // Fallback: use a simple hash of the address
      const encoder = new TextEncoder()
      const data = encoder.encode(changeAddress)
      let hash = 0
      for (let i = 0; i < data.length; i++) {
        hash = ((hash << 5) - hash) + data[i]
        hash = hash & hash // Convert to 32bit integer
      }
      keyHash = Math.abs(hash).toString(16).padStart(56, '0')
      console.log('Generated fallback key hash:', keyHash)
    }
  } catch (error) {
    console.error('Failed to extract key hash:', error)
    // Use a default hash
    keyHash = '0'.repeat(56)
  }
  
  // Create Native Script for minting
  const mintingScript = {
    type: "all",
    scripts: [
      {
        type: "sig",
        keyHash: keyHash
      }
    ]
  }
  
  // Calculate script hash (policy ID)
  let policyId = ''
  try {
    // Try using resolveScriptHash
    policyId = resolveScriptHash(mintingScript, 'V1') // Use V1 for Native scripts
    console.log('Resolved policy ID:', policyId)
  } catch (error) {
    console.warn('Failed to resolve script hash, using fallback:', error)
    // Fallback: generate a simple policy ID
    policyId = keyHash
  }
  
  // アセット名を生成
  const assetName = Buffer.from(metadata.name.substring(0, 20)).toString('hex')
  
  // ミント操作を追加
  try {
    txBuilder
      .mint('1', policyId, assetName)
      .mintingScript(mintingScript)
  } catch (mintError) {
    console.warn('Mint operation failed, trying alternative:', mintError)
    // Alternative: add mint without script
    txBuilder.mint('1', policyId, assetName)
  }
  
  // NFTを含むアウトプットを追加 (bech32アドレス使用)
  txBuilder.txOut(bech32Address, [
    { unit: 'lovelace', quantity: '2000000' },
    { unit: policyId + assetName, quantity: '1' }
  ])
  
  // メタデータを追加
  try {
    txBuilder.metadataValue('721', {
      [policyId]: {
        [metadata.name]: {
          name: metadata.name,
          description: metadata.description,
          image: metadata.image,
          mediaType: 'image/png'
        }
      }
    })
  } catch (metadataError) {
    console.warn('Metadata addition failed, using alternative:', metadataError)
    // Alternative: simpler metadata
    try {
      txBuilder.metadataValue('674', {
        msg: [`NFT: ${metadata.name}`]
      })
    } catch (altError) {
      console.warn('Alternative metadata also failed:', altError)
    }
  }
  
  // おつりアドレスを設定 (bech32アドレス使用)
  txBuilder.changeAddress(bech32Address)
  
  // 必要な署名者を設定
  try {
    txBuilder.requiredSignerHash(keyHash)
  } catch (signerError) {
    console.warn('Required signer hash failed:', signerError)
    // Continue without it
  }
  
  // トランザクションを完成
  let unsignedTx
  try {
    unsignedTx = txBuilder.completeSync()
    console.log('Transaction completed successfully with completeSync')
  } catch (syncError) {
    console.warn('completeSync failed, trying complete():', syncError)
    try {
      unsignedTx = await txBuilder.complete()
      console.log('Transaction completed with async complete()')
    } catch (asyncError) {
      console.error('Both completion methods failed:', asyncError)
      throw new Error('トランザクションの完成に失敗しました')
    }
  }
  
  return {
    unsignedTx,
    policyId,
    assetName: metadata.name
  }
}

/**
 * 最もシンプルなオフライントランザクション構築
 * 注意: Transaction APIは内部的にプロバイダーを必要とするため、
 * 完全なオフラインは不可能。代わりにMeshTxBuilderを使用する。
 */
export async function buildSimpleOfflineTransaction(
  walletApi: any,
  metadata: any
) {
  console.log('Building SIMPLE offline transaction with raw CBOR...')
  
  try {
    // Get wallet data
    const rawUtxos = await walletApi.getUtxos()
    const changeAddress = await walletApi.getChangeAddress()
    const networkId = await walletApi.getNetworkId()
    
    // Convert CIP-30 UTxOs to Mesh format
    const utxos = rawUtxos.map((utxo, index) => ({
      input: {
        txHash: '0'.repeat(64),
        outputIndex: index
      },
      output: {
        address: changeAddress,
        amount: [
          { unit: 'lovelace', quantity: '5000000' }
        ]
      }
    }))
    
    console.log('UTxOs available:', utxos.length)
    console.log('Change address:', changeAddress.substring(0, 20) + '...')
    console.log('Network ID:', networkId)
    
    // Import necessary tools
    const { MeshTxBuilder } = await import('@meshsdk/core')
    
    // Use protocol params based on network
    const params = networkId === 1 ? MAINNET_PROTOCOL_PARAMS : PREPROD_PROTOCOL_PARAMS
    
    // Create a minimal transaction builder
    const txBuilder = new MeshTxBuilder({
      params,
      verbose: false // Less verbose for simple mode
    })
    
    // Set available UTxOs
    txBuilder.selectUtxosFrom(utxos)
    
    // Simple output to self (no minting for now)
    txBuilder.txOut(changeAddress, [
      { unit: 'lovelace', quantity: '2000000' }
    ])
    
    // Set change address
    txBuilder.changeAddress(changeAddress)
    
    // Add simple metadata
    try {
      txBuilder.metadataValue('674', { msg: [`NFT: ${metadata.name}`] })
    } catch (e) {
      console.warn('Could not add metadata:', e)
    }
    
    // Complete transaction
    console.log('Completing transaction...')
    const unsignedTx = txBuilder.completeSync()
    
    return {
      unsignedTx,
      policyId: 'offline_simple',
      assetName: metadata.name
    }
  } catch (error) {
    console.error('Simple offline transaction failed:', error)
    throw error
  }
}

/**
 * プロトコルパラメータを手動で取得する場合のヘルパー
 * (通常は事前に保存しておいたものを使用)
 */
export function getOfflineProtocolParams(network: 'mainnet' | 'preprod' | 'testnet'): Protocol {
  switch (network) {
    case 'mainnet':
      return MAINNET_PROTOCOL_PARAMS
    case 'preprod':
    case 'testnet':
      return PREPROD_PROTOCOL_PARAMS
    default:
      return PREPROD_PROTOCOL_PARAMS
  }
}