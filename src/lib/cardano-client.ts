import { BLOCKFROST_PROJECT_ID, NETWORK, CIP25_METADATA_LABEL } from './constants'
import {
  withTimeout,
  retryWalletOperation,
  checkWalletReadiness,
  signAndSubmitTransaction,
  parseWalletError
} from './wallet-helper'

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

  const { Lucid, Blockfrost } = await import('lucid-cardano')
  
  // APIキーが無効な場合はエラーを投げる（ミント機能にはBlockfrostが必須）
  if (!apiKeyToUse || apiKeyToUse === 'your_preprod_project_id_here' || apiKeyToUse.length < 10) {
    const errorMsg = 'Blockfrost APIキーが必要です。画面下部のBlockfrost APIキー入力欄に、有効なAPIキーを入力してください。\n\n取得方法:\n1. https://blockfrost.io にアクセス\n2. 無料アカウントを作成\n3. "Cardano Mainnet"または"Cardano Preview"プロジェクトを作成\n4. APIキーをコピーして入力'
    console.error(errorMsg)
    throw new Error(errorMsg)
  }

  try {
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
    console.log('✅ Lucid initialized with Blockfrost provider')
  } catch (error) {
    console.error('❌ Failed to initialize Lucid with Blockfrost:', error)
    throw new Error('Blockfrost APIキーが無効です。正しいAPIキーを入力してください。')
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
  // ウォレットの準備状態を確認
  console.log('🔍 Checking wallet readiness...');
  const isReady = await checkWalletReadiness(walletApi);
  if (!isReady) {
    throw new Error(
      'ウォレットが応答しません。Yoroiウォレットが開いているか、ロックされていないか確認してください。'
    );
  }
  console.log('✅ Wallet is ready');

  const lucid = await initLucid(blockfrostApiKey)
  const { fromText } = await import('lucid-cardano')
  
  lucid.selectWallet(walletApi)

  // ウォレット情報を取得（リトライ付き）
  console.log('💰 Getting wallet information...');
  try {
    const address = await retryWalletOperation(
      () => lucid.wallet.address(),
      3,
      1000,
      'Get wallet address'
    );
    console.log('✅ Wallet address:', address);
    
    const utxos = await retryWalletOperation(
      () => lucid.wallet.getUtxos(),
      3,
      1000,
      'Get UTXOs'
    );
    console.log('✅ UTXOs:', utxos.length, 'utxos found');
    
    if (utxos.length === 0) {
      throw new Error('UTXOが見つかりません。ウォレットにADAがあることを確認してください。');
    }
  } catch (error: any) {
    console.error('❌ Error getting wallet info:', error);
    throw new Error(
      `ウォレット情報の取得に失敗しました: ${parseWalletError(error)}`
    );
  }

  // 現在のスロットを取得
  let currentSlot: number
  let validUntil: number
  
  try {
    currentSlot = await lucid.currentSlot()
    validUntil = currentSlot + 10000
    console.log('✅ Current slot:', currentSlot, 'Valid until:', validUntil);
  } catch (error) {
    console.warn('⚠️ Could not get current slot from network, using fallback calculation');
    const now = Date.now()
    const cardanoStartTime = 1506203091000
    const slotLength = 1000
    currentSlot = Math.floor((now - cardanoStartTime) / slotLength)
    validUntil = currentSlot + 10000
  }
  
  // Minting policy を作成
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
  console.log('✅ Policy ID:', policyId);
  
  const assets = { [`${policyId}${fromText(assetName)}`]: 1n }
  const nftMetadata = createNFTMetadata(policyId, fromText(assetName), metadata)

  // トランザクションをビルド
  console.log('🔨 Building transaction...');
  let tx;
  try {
    tx = await lucid
      .newTx()
      .mintAssets(assets)
      .validTo(validUntil)
      .attachMintingPolicy(mintingPolicy)
      .attachMetadata(CIP25_METADATA_LABEL, nftMetadata[CIP25_METADATA_LABEL])
      .complete()
    
    console.log('✅ Transaction built successfully');
    console.log('💰 Estimated fee:', Number(tx.fee) / 1_000_000, 'ADA');
  } catch (error: any) {
    console.error('❌ Transaction build failed:', error);
    throw new Error(`トランザクション構築に失敗しました: ${parseWalletError(error)}`);
  }

  // トランザクションに署名して送信（タイムアウトとリトライ付き）
  try {
    const txHash = await signAndSubmitTransaction(tx, 'NFT Mint');
    
    return {
      txHash,
      policyId,
      assetNames: [assetName]
    };
  } catch (error: any) {
    console.error('❌ Minting failed:', error);
    throw error; // parseWalletError は signAndSubmitTransaction 内で既に呼ばれている
  }
}

export async function mintBatchNFTs(
  walletApi: any,
  nfts: Array<{ assetName: string; metadata: NFTMetadata }>,
  blockfrostApiKey?: string
): Promise<MintResult> {
  // ウォレットの準備状態を確認
  console.log('🔍 Checking wallet readiness...');
  const isReady = await checkWalletReadiness(walletApi);
  if (!isReady) {
    throw new Error(
      'ウォレットが応答しません。Yoroiウォレットが開いているか、ロックされていないか確認してください。'
    );
  }

  const lucid = await initLucid(blockfrostApiKey)
  const { fromText } = await import('lucid-cardano')
  
  lucid.selectWallet(walletApi)

  let currentSlot: number
  let validUntil: number
  
  try {
    currentSlot = await lucid.currentSlot()
    validUntil = currentSlot + 10000
  } catch (error) {
    console.warn('Could not get current slot from network, using fallback calculation');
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

  console.log('🔨 Building batch transaction...');
  const tx = await lucid
    .newTx()
    .mintAssets(assets)
    .validTo(validUntil)
    .attachMintingPolicy(mintingPolicy)
    .attachMetadata(CIP25_METADATA_LABEL, fullMetadata[CIP25_METADATA_LABEL])
    .complete()

  console.log('✅ Batch transaction built, fee:', Number(tx.fee) / 1_000_000, 'ADA');

  const txHash = await signAndSubmitTransaction(tx, 'Batch NFT Mint');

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