export const NETWORK = process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 'mainnet' : 'preprod'

export const BLOCKFROST_PROJECT_ID = NETWORK === 'mainnet' 
  ? process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET
  : process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_PREPROD

export const BLOCKFROST_IPFS_PROJECT_ID = process.env.BLOCKFROST_IPFS_PROJECT_ID

export const BLOCKFROST_URL = NETWORK === 'mainnet'
  ? 'https://cardano-mainnet.blockfrost.io/api/v0'
  : 'https://cardano-preprod.blockfrost.io/api/v0'

export const BLOCKFROST_IPFS_URL = 'https://ipfs.blockfrost.io/api/v0'

export const MAX_BATCH_SIZE = parseInt(process.env.NEXT_PUBLIC_MAX_BATCH_SIZE || '25')
export const MAX_FILE_SIZE = parseInt(process.env.NEXT_PUBLIC_MAX_FILE_SIZE || '104857600') // 100MB

export const SUPPORTED_WALLETS = ['nami', 'eternl', 'yoroi', 'flint', 'lace', 'begin', 'nufi'] as const

export const MINT_FEE_SINGLE = 0.17
export const MINT_FEE_BATCH_10 = 0.492
export const ESTIMATED_FEE_PER_NFT = 0.049

export const CIP25_METADATA_LABEL = 721