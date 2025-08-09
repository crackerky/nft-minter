import { BLOCKFROST_PROJECT_ID, BLOCKFROST_URL, BLOCKFROST_IPFS_PROJECT_ID, BLOCKFROST_IPFS_URL } from './constants'

let blockfrost: any = null

if (typeof window === 'undefined') {
  // Server-side only
  const { BlockFrostAPI } = require('@blockfrost/blockfrost-js')
  blockfrost = new BlockFrostAPI({
    projectId: BLOCKFROST_PROJECT_ID!,
    customBackend: BLOCKFROST_URL,
  })
}

export { blockfrost }

export interface IPFSUploadResponse {
  name: string
  ipfs_hash: string
  size: string
}

export async function uploadToIPFS(file: File, ipfsApiKey?: string): Promise<IPFSUploadResponse> {
  const apiKey = ipfsApiKey || BLOCKFROST_IPFS_PROJECT_ID
  
  console.log('IPFS Upload - API Key check:', {
    providedKey: ipfsApiKey ? 'Provided' : 'Not provided',
    envKey: BLOCKFROST_IPFS_PROJECT_ID ? 'Set' : 'Not set',
    usingKey: apiKey ? 'Available' : 'Not available',
    BLOCKFROST_IPFS_URL,
  })
  
  if (!apiKey) {
    throw new Error('IPFS API key is required. Please provide your Blockfrost IPFS API key.')
  }

  // APIキーの形式チェック
  if (!apiKey.startsWith('ipfs_')) {
    throw new Error('Invalid IPFS API key format. The key should start with "ipfs_"')
  }

  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${BLOCKFROST_IPFS_URL}/ipfs/add`, {
    method: 'POST',
    headers: {
      'project_id': apiKey,
    },
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.text()
    
    // API認証エラーの場合
    if (response.status === 403 || response.status === 401) {
      throw new Error('IPFS API key authentication failed. Please check your API key.')
    }
    
    throw new Error(`IPFS upload failed: ${errorData}`)
  }

  return response.json()
}

export async function pinIPFSHash(ipfsHash: string, ipfsApiKey?: string): Promise<void> {
  const apiKey = ipfsApiKey || BLOCKFROST_IPFS_PROJECT_ID
  
  if (!apiKey) {
    throw new Error('IPFS API key is required for pinning.')
  }

  const response = await fetch(`${BLOCKFROST_IPFS_URL}/ipfs/pin/add/${ipfsHash}`, {
    method: 'POST',
    headers: {
      'project_id': apiKey,
    },
  })

  if (!response.ok) {
    const errorData = await response.text()
    
    // API認証エラーの場合
    if (response.status === 403 || response.status === 401) {
      throw new Error('IPFS API key authentication failed during pinning.')
    }
    
    throw new Error(`IPFS pin failed: ${errorData}`)
  }
}

export async function getAccountInfo(address: string) {
  try {
    const account = await blockfrost.addresses(address)
    return account
  } catch (error) {
    console.error('Error fetching account info:', error)
    throw error
  }
}

export async function getUtxos(address: string) {
  try {
    const utxos = await blockfrost.addressesUtxos(address)
    return utxos
  } catch (error) {
    console.error('Error fetching UTXOs:', error)
    throw error
  }
}

export async function getLatestEpoch() {
  try {
    const epoch = await blockfrost.epochsLatest()
    return epoch
  } catch (error) {
    console.error('Error fetching latest epoch:', error)
    throw error
  }
}

export async function submitTransaction(txCbor: string) {
  try {
    const result = await blockfrost.txSubmit(txCbor)
    return result
  } catch (error) {
    console.error('Error submitting transaction:', error)
    throw error
  }
}

export async function getProtocolParameters() {
  try {
    const params = await blockfrost.epochsLatestParameters()
    return params
  } catch (error) {
    console.error('Error fetching protocol parameters:', error)
    throw error
  }
}