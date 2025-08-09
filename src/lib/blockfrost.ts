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

export async function uploadToIPFS(file: File): Promise<IPFSUploadResponse> {
  console.log('IPFS Upload - Environment check:', {
    BLOCKFROST_IPFS_PROJECT_ID: BLOCKFROST_IPFS_PROJECT_ID ? 'Set' : 'Not set',
    BLOCKFROST_IPFS_URL,
  })
  
  if (!BLOCKFROST_IPFS_PROJECT_ID) {
    throw new Error('IPFS project ID not configured. Please set BLOCKFROST_IPFS_PROJECT_ID in your .env.local file.')
  }

  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${BLOCKFROST_IPFS_URL}/ipfs/add`, {
    method: 'POST',
    headers: {
      'project_id': BLOCKFROST_IPFS_PROJECT_ID,
    },
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.text()
    throw new Error(`IPFS upload failed: ${errorData}`)
  }

  return response.json()
}

export async function pinIPFSHash(ipfsHash: string): Promise<void> {
  if (!BLOCKFROST_IPFS_PROJECT_ID) {
    throw new Error('IPFS project ID not configured')
  }

  const response = await fetch(`${BLOCKFROST_IPFS_URL}/ipfs/pin/add/${ipfsHash}`, {
    method: 'POST',
    headers: {
      'project_id': BLOCKFROST_IPFS_PROJECT_ID,
    },
  })

  if (!response.ok) {
    const errorData = await response.text()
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