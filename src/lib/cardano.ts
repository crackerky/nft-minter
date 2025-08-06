import { 
  Blockfrost, 
  Lucid, 
  MintingPolicy,
  PolicyId,
  SpendingValidator,
  TxHash,
  fromHex,
  toHex,
  C,
  fromText,
  Data,
  Constr,
  Assets
} from 'lucid-cardano'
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

let lucid: Lucid | null = null

export async function initLucid(): Promise<Lucid> {
  if (lucid) return lucid

  if (!BLOCKFROST_PROJECT_ID) {
    throw new Error('Blockfrost project ID not configured')
  }

  lucid = await Lucid.new(
    new Blockfrost(
      NETWORK === 'mainnet' 
        ? 'https://cardano-mainnet.blockfrost.io/api/v0'
        : 'https://cardano-preprod.blockfrost.io/api/v0',
      BLOCKFROST_PROJECT_ID
    ),
    NETWORK === 'mainnet' ? 'Mainnet' : 'Preview'
  )

  return lucid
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
  metadata: NFTMetadata
): Promise<MintResult> {
  const lucidInstance = await initLucid()
  lucidInstance.selectWallet(walletApi)

  const currentSlot = await lucidInstance.currentSlot()
  const validUntil = currentSlot + 10000
  
  const mintingPolicy: MintingPolicy = lucidInstance.utils.nativeScriptFromJson({
    type: 'all',
    scripts: [
      {
        type: 'before',
        slot: validUntil
      }
    ]
  })

  const policyId: PolicyId = lucidInstance.utils.mintingPolicyToId(mintingPolicy)
  
  const assets: Assets = { [`${policyId}${fromText(assetName)}`]: 1n }
  
  const nftMetadata = createNFTMetadata(policyId, fromText(assetName), metadata)

  const tx = await lucidInstance
    .newTx()
    .mintAssets(assets)
    .validTo(validUntil)
    .attachMintingPolicy(mintingPolicy)
    .attachMetadata(CIP25_METADATA_LABEL, nftMetadata[CIP25_METADATA_LABEL])
    .complete()

  const signedTx = await tx.sign().complete()
  const txHash = await signedTx.submit()

  return {
    txHash,
    policyId,
    assetNames: [assetName]
  }
}

export async function mintBatchNFTs(
  walletApi: any,
  nfts: Array<{ assetName: string; metadata: NFTMetadata }>
): Promise<MintResult> {
  const lucidInstance = await initLucid()
  lucidInstance.selectWallet(walletApi)

  const currentSlot = await lucidInstance.currentSlot()
  const validUntil = currentSlot + 10000
  
  const mintingPolicy: MintingPolicy = lucidInstance.utils.nativeScriptFromJson({
    type: 'all',
    scripts: [
      {
        type: 'before',
        slot: validUntil
      }
    ]
  })

  const policyId: PolicyId = lucidInstance.utils.mintingPolicyToId(mintingPolicy)
  
  const assets: Assets = {}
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

  const tx = await lucidInstance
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
    const lucidInstance = await initLucid()
    lucidInstance.selectWallet(walletApi)

    const currentSlot = await lucidInstance.currentSlot()
    const validUntil = currentSlot + 10000
    
    const mintingPolicy: MintingPolicy = lucidInstance.utils.nativeScriptFromJson({
      type: 'all',
      scripts: [
        {
          type: 'before',
          slot: validUntil
        }
      ]
    })

    const policyId: PolicyId = lucidInstance.utils.mintingPolicyToId(mintingPolicy)
    
    const assets: Assets = {}
    for (let i = 0; i < nftCount; i++) {
      assets[`${policyId}${fromText(`TestNFT${i}`)}`] = 1n
    }

    const tx = await lucidInstance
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