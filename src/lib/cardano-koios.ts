import { NETWORK, CIP25_METADATA_LABEL } from './constants'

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

/**
 * Koiosを使用してLucidを初期化（APIキー不要）
 */
export async function initLucidWithKoios() {
  if (lucidInstance) return lucidInstance

  console.log('Initializing Lucid with Koios (free, no API key required)')
  
  try {
    // Check if we're in browser environment
    if (typeof window === 'undefined') {
      throw new Error('Lucid Evolution requires browser environment')
    }

    // Try to import Lucid Evolution with error handling
    let Lucid: any, Koios: any
    
    try {
      const lucidModule = await import('@lucid-evolution/lucid')
      Lucid = lucidModule.Lucid
      Koios = lucidModule.Koios
      
      console.log('Lucid module imported successfully', { 
        hasLucid: !!Lucid, 
        hasKoios: !!Koios,
        moduleKeys: Object.keys(lucidModule)
      })
    } catch (importError) {
      console.error('Failed to import Lucid Evolution:', importError)
      throw new Error('Lucid Evolution library could not be loaded')
    }

    if (!Lucid || !Koios) {
      throw new Error('Lucid or Koios constructor not found in module')
    }
    
    // Koiosの公開エンドポイント（完全無料、APIキー不要）
    const koiosUrl = NETWORK === 'mainnet' 
      ? 'https://api.koios.rest/api/v1'
      : 'https://preprod.koios.rest/api/v1'
    
    console.log('Creating Koios provider with URL:', koiosUrl)
    const koiosProvider = new Koios(koiosUrl)
    console.log('Koios provider created:', !!koiosProvider)
    
    console.log('Initializing Lucid with Koios provider...')
    lucidInstance = await Lucid(
      koiosProvider,
      NETWORK === 'mainnet' ? 'Mainnet' : 'Preprod'
    )
    
    console.log('Lucid initialized with Koios successfully')
  } catch (error) {
    console.error('Failed to initialize Lucid with Koios:', error)
    lucidInstance = null
    
    // Provide more specific error message
    if (error instanceof Error) {
      if (error.message.includes('could not be loaded')) {
        throw new Error('Cardanoライブラリの読み込みに失敗しました。ページを再読み込みしてください。')
      } else if (error.message.includes('not found in module')) {
        throw new Error('Cardanoライブラリの初期化に問題があります。')
      }
    }
    
    throw new Error('Koiosの初期化に失敗しました。ブラウザ環境とネットワーク接続を確認してください。')
  }

  return lucidInstance
}

export async function mintSingleNFT(
  walletApi: any,
  assetName: string,
  metadata: NFTMetadata
): Promise<MintResult> {
  const lucid = await initLucidWithKoios()
  
  // ウォレットを選択
  lucid.selectWallet(walletApi)

  console.log('Wallet selected, getting UTXOs...')
  
  try {
    const address = await lucid.wallet().address()
    console.log('Wallet address:', address)
    
    const utxos = await lucid.wallet().getUtxos()
    console.log('UTXOs:', utxos.length, 'utxos found')
    
    if (utxos.length === 0) {
      throw new Error('ウォレットにUTXOが見つかりません。ADAが入っているか確認してください。')
    }
  } catch (error) {
    console.error('Error getting wallet info:', error)
    throw new Error('ウォレット情報の取得に失敗しました。')
  }

  // タイムロックポリシーを作成
  const currentSlot = await lucid.provider.currentSlot()
  const validUntil = currentSlot + 10000 // 約2.7時間後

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
  
  // アセット名をエンコード（動的インポート）
  const { fromText } = await import('@lucid-evolution/lucid')
  const encodedAssetName = fromText(assetName)
  const unit = policyId + encodedAssetName
  
  // CIP-25メタデータを作成
  const nftMetadata = {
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

  console.log('Building transaction...')
  
  try {
    const tx = await lucid
      .newTx()
      .mintAssets({ [unit]: BigInt(1) })
      .validTo(validUntil)
      .attachMintingPolicy(mintingPolicy)
      .attachMetadata(CIP25_METADATA_LABEL, nftMetadata)
      .complete()
    
    console.log('Transaction built, signing...')
    
    const signedTx = await tx.sign.withWallet().complete()
    const txHash = await signedTx.submit()
    
    console.log('Transaction submitted:', txHash)
    
    return {
      txHash,
      policyId,
      assetNames: [assetName]
    }
  } catch (error) {
    console.error('Transaction error:', error)
    if (error instanceof Error) {
      if (error.message.includes('UTxO Balance Insufficient')) {
        throw new Error('ADAの残高が不足しています。手数料をカバーするのに十分なADAが必要です。')
      }
      throw new Error(`トランザクション作成エラー: ${error.message}`)
    }
    throw error
  }
}

export async function estimateTransactionFee(
  walletApi: any,
  nftCount: number
): Promise<number> {
  try {
    const lucid = await initLucidWithKoios()
    lucid.selectWallet(walletApi)

    const currentSlot = await lucid.provider.currentSlot()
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
    
    // 動的インポート
    const { fromText } = await import('@lucid-evolution/lucid')
    
    const assets: any = {}
    for (let i = 0; i < nftCount; i++) {
      const unit = policyId + fromText(`TestNFT${i}`)
      assets[unit] = BigInt(1)
    }

    const tx = await lucid
      .newTx()
      .mintAssets(assets)
      .validTo(validUntil)
      .attachMintingPolicy(mintingPolicy)
      .complete()

    // 手数料をADAに変換
    return Number(tx.fee) / 1000000
  } catch (error) {
    console.error('Error estimating transaction fee:', error)
    // デフォルトの見積もり値を返す
    return 0.17 + (nftCount * 0.02)
  }
}