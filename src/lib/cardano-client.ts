import { BLOCKFROST_PROJECT_ID, NETWORK, CIP25_METADATA_LABEL } from './constants'

export interface NFTMetadata {
  name: string
  description: string
  image: string
  traits?: { [key: string]: string | number }
  mediaType?: string
}

export interface MintResult {
  txHash: string
  policyId: string
  assetNames: string[]
}

let lucidInstance: any = null
let currentApiKey: string | null = null

export async function initLucid(dynamicApiKey?: string) {
  // 動的APIキーが提供された場合、または既存のインスタンスと異なるキーの場合は再初期化
  const apiKeyToUse = dynamicApiKey || BLOCKFROST_PROJECT_ID
  
  if (lucidInstance && currentApiKey === apiKeyToUse) {
    return lucidInstance
  }

  // Blockfrostキーのチェックを改善
  if (!apiKeyToUse || apiKeyToUse === 'your_preprod_project_id_here') {
    console.warn('Blockfrost project ID not fully configured. Some features may be limited.')
  }

  const { Lucid, Blockfrost } = await import('lucid-cardano')
  
  try {
    if (apiKeyToUse && apiKeyToUse !== 'your_preprod_project_id_here') {
      lucidInstance = await Lucid.new(
        new Blockfrost(
          NETWORK === 'mainnet' 
            ? 'https://cardano-mainnet.blockfrost.io/api/v0'
            : 'https://cardano-preprod.blockfrost.io/api/v0',
          apiKeyToUse
        ),
        NETWORK === 'mainnet' ? 'Mainnet' : 'Preview'
      )
      currentApiKey = apiKeyToUse
    } else {
      // Blockfrostなしで初期化（制限モード）
      console.warn('Initializing Lucid without Blockfrost provider - limited functionality')
      lucidInstance = await Lucid.new(
        undefined,
        NETWORK === 'mainnet' ? 'Mainnet' : 'Preview'
      )
      currentApiKey = null
    }
  } catch (error) {
    console.error('Failed to initialize Lucid with Blockfrost:', error)
    // Blockfrostなしで初期化を試行
    lucidInstance = await Lucid.new(
      undefined,
      NETWORK === 'mainnet' ? 'Mainnet' : 'Preview'
    )
    currentApiKey = null
  }

  return lucidInstance
}

export function createTimeLockedPolicy(validUntil: number): string {
  const nativeScript = {
    type: 'all',
    scripts: [
      {
        type: 'before',
        slot: validUntil
      }
    ]
  }
  
  return JSON.stringify(nativeScript)
}

export function createNFTMetadata(
  policyId: string, 
  assetName: string, 
  metadata: NFTMetadata
): any {
  return {
    [CIP25_METADATA_LABEL]: {
      [policyId]: {
        [assetName]: {
          name: metadata.name,
          description: metadata.description,
          image: metadata.image,
          mediaType: metadata.mediaType || 'image/jpeg',
          ...(metadata.traits && { traits: metadata.traits })
        }
      }
    }
  }
}

export async function mintSingleNFT(
  walletApi: any,
  assetName: string,
  metadata: NFTMetadata,
  blockfrostApiKey?: string
): Promise<MintResult> {
  const lucid = await initLucid(blockfrostApiKey)
  const { fromText } = await import('lucid-cardano')
  
  lucid.selectWallet(walletApi)

  // デバッグ情報を追加
  console.log('Wallet API selected')
  
  try {
    const address = await lucid.wallet.address()
    console.log('Wallet address:', address)
    
    const utxos = await lucid.wallet.getUtxos()
    console.log('UTXOs:', utxos.length, 'utxos found')
    
    if (utxos.length === 0) {
      throw new Error('No UTXOs found in wallet. Please ensure your wallet has some ADA.')
    }
  } catch (error) {
    console.error('Error getting wallet info:', error)
    throw new Error('Failed to get wallet information. Please ensure your wallet is properly connected.')
  }

  // Blockfrostなしの場合は、適当な将来のスロットを使用
  let currentSlot: number
  let validUntil: number
  
  try {
    currentSlot = await lucid.currentSlot()
    validUntil = currentSlot + 10000
  } catch (error) {
    console.warn('Could not get current slot from network, using fallback calculation')
    // Cardanoエポック開始時刻からの経過時間でスロットを計算
    const now = Date.now()
    const cardanoStartTime = 1506203091000 // 2017-09-23T21:44:51Z
    const slotLength = 1000 // 1秒 = 1スロット
    currentSlot = Math.floor((now - cardanoStartTime) / slotLength)
    validUntil = currentSlot + 10000 // 約2.7時間後
  }
  
  const mintingPolicy = lucid.utils.nativeScriptFromJson({
    type: 'all',
    scripts: [
      {
        type: 'before',
        slot: validUntil
      }
    ]
  })

  const policyId = lucid.utils.mintingPolicyToId(mintingPolicy)
  
  const assets = { [`${policyId}${fromText(assetName)}`]: 1n }
  
  const nftMetadata = createNFTMetadata(policyId, fromText(assetName), metadata)

  console.log('Building transaction...')
  try {
    const tx = await lucid
      .newTx()
      .mintAssets(assets)
      .validTo(validUntil)
      .attachMintingPolicy(mintingPolicy)
      .attachMetadata(CIP25_METADATA_LABEL, nftMetadata[CIP25_METADATA_LABEL])
      .complete()
    
    console.log('Transaction built successfully, fee:', tx.fee)
    
    const signedTx = await tx.sign().complete()
    const txHash = await signedTx.submit()

    return {
      txHash,
      policyId,
      assetNames: [assetName]
    }
  } catch (error) {
    console.error('Detailed mint error:', error)
    if (error instanceof Error) {
      if (error.message.includes('Cannot convert undefined to a BigInt')) {
        throw new Error('ウォレットの残高情報が取得できません。ウォレットが正しく接続されているか、十分なADAがあるか確認してください。')
      } else if (error.message.includes('UTxO Balance Insufficient')) {
        throw new Error('ADAの残高が不足しています。手数料とミント費用をカバーするのに十分なADAが必要です。')
      } else if (error.message.includes('slot')) {
        throw new Error('タイムスロットエラー: ネットワークとの同期に問題があります。少し待ってから再試行してください。')
      }
      throw new Error(`ミント処理でエラーが発生しました: ${error.message}`)
    }
    throw error
  }
}

export async function mintBatchNFTs(
  walletApi: any,
  nfts: Array<{ assetName: string; metadata: NFTMetadata }>,
  blockfrostApiKey?: string
): Promise<MintResult> {
  const lucid = await initLucid(blockfrostApiKey)
  const { fromText } = await import('lucid-cardano')
  
  lucid.selectWallet(walletApi)

  // Blockfrostなしの場合は、適当な将来のスロットを使用
  let currentSlot: number
  let validUntil: number
  
  try {
    currentSlot = await lucid.currentSlot()
    validUntil = currentSlot + 10000
  } catch (error) {
    console.warn('Could not get current slot from network, using fallback calculation')
    const now = Date.now()
    const cardanoStartTime = 1506203091000
    const slotLength = 1000
    currentSlot = Math.floor((now - cardanoStartTime) / slotLength)
    validUntil = currentSlot + 10000
  }
  
  const mintingPolicy = lucid.utils.nativeScriptFromJson({
    type: 'all',
    scripts: [
      {
        type: 'before',
        slot: validUntil
      }
    ]
  })

  const policyId = lucid.utils.mintingPolicyToId(mintingPolicy)
  
  const assets: any = {}
  const batchMetadata: any = {}
  
  nfts.forEach(({ assetName, metadata }) => {
    const hexAssetName = fromText(assetName)
    assets[`${policyId}${hexAssetName}`] = 1n
    
    batchMetadata[hexAssetName] = {
      name: metadata.name,
      description: metadata.description,
      image: metadata.image,
      mediaType: metadata.mediaType || 'image/jpeg',
      ...(metadata.traits && { traits: metadata.traits })
    }
  })

  const fullMetadata = {
    [CIP25_METADATA_LABEL]: {
      [policyId]: batchMetadata
    }
  }

  const tx = await lucid
    .newTx()
    .mintAssets(assets)
    .validTo(validUntil)
    .attachMintingPolicy(mintingPolicy)
    .attachMetadata(CIP25_METADATA_LABEL, fullMetadata[CIP25_METADATA_LABEL])
    .complete()

  const signedTx = await tx.sign().complete()
  const txHash = await signedTx.submit()

  return {
    txHash,
    policyId,
    assetNames: nfts.map(nft => nft.assetName)
  }
}

export async function estimateTransactionFee(
  walletApi: any,
  nftCount: number
): Promise<number> {
  try {
    const lucid = await initLucid()
    const { fromText } = await import('lucid-cardano')
    
    lucid.selectWallet(walletApi)

    const currentSlot = await lucid.currentSlot()
    const validUntil = currentSlot + 10000
    
    const mintingPolicy = lucid.utils.nativeScriptFromJson({
      type: 'all',
      scripts: [
        {
          type: 'before',
          slot: validUntil
        }
      ]
    })

    const policyId = lucid.utils.mintingPolicyToId(mintingPolicy)
    
    const assets: any = {}
    for (let i = 0; i < nftCount; i++) {
      assets[`${policyId}${fromText(`TestNFT${i}`)}`] = 1n
    }

    const tx = await lucid
      .newTx()
      .mintAssets(assets)
      .validTo(validUntil)
      .attachMintingPolicy(mintingPolicy)
      .complete()

    return Number(tx.fee) / 1000000
  } catch (error) {
    console.error('Error estimating transaction fee:', error)
    throw error
  }
}