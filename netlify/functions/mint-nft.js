// NFT Minting function using Koios API for transaction building
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

exports.handler = async (event, context) => {
  // Handle CORS
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      },
      body: ''
    }
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ error: 'Method not allowed' })
    }
  }

  try {
    const {
      walletAddress,
      nftMetadata,
      signedTransaction
    } = JSON.parse(event.body || '{}')

    console.log('NFT Mint request:', {
      hasWalletAddress: !!walletAddress,
      hasNftMetadata: !!nftMetadata,
      hasSignedTransaction: !!signedTransaction,
      metadataName: nftMetadata?.name
    })

    // Step 1: Build transaction (if not signed yet)
    if (!signedTransaction && walletAddress && nftMetadata) {
      console.log('Building NFT transaction...')
      
      // Get protocol parameters from Koios
      const paramsResponse = await fetch(`${KOIOS_BASE_URL}/epoch_params?_epoch_no=latest`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      })

      if (!paramsResponse.ok) {
        throw new Error(`Failed to get protocol parameters: ${paramsResponse.status}`)
      }

      const paramsData = await paramsResponse.json()
      const protocolParams = paramsData[0] || {}

      // Get UTxOs for the wallet
      const utxoResponse = await fetch(`${KOIOS_BASE_URL}/address_utxos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ _addresses: [walletAddress] })
      })

      if (!utxoResponse.ok) {
        throw new Error(`Failed to get UTxOs: ${utxoResponse.status}`)
      }

      const utxos = await utxoResponse.json()
      console.log('Retrieved UTxOs:', utxos?.length || 0)

      // Calculate fees (simplified)
      const baseFee = 0.2 // ADA
      const metadataFee = 0.5 // ADA for NFT metadata
      const totalFeeAda = baseFee + metadataFee
      const totalFeeLovelace = Math.floor(totalFeeAda * 1000000)

      // Generate policy ID for this NFT
      const policyId = generatePolicyId()
      const assetName = nftMetadata.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 32)

      // Prepare NFT metadata in CIP-25 format
      const cip25Metadata = {
        721: { // CIP-25 NFT metadata label
          [policyId]: {
            [assetName]: {
              name: nftMetadata.name,
              description: nftMetadata.description,
              image: nftMetadata.image,
              mediaType: nftMetadata.mediaType || "image/png",
              ...(nftMetadata.traits || {})
            }
          }
        }
      }

      // Create simplified transaction structure for signing
      const transactionCbor = createMintingTransaction({
        walletAddress,
        utxos: utxos.slice(0, 3), // Use first 3 UTxOs
        policyId,
        assetName,
        metadata: cip25Metadata,
        fee: totalFeeLovelace,
        protocolParams
      })

      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({
          success: true,
          action: 'transaction_built',
          transactionData: {
            cbor: transactionCbor,
            protocolParams: {
              minFeeA: protocolParams.min_fee_a || 44,
              minFeeB: protocolParams.min_fee_b || 155381,
              maxTxSize: protocolParams.max_tx_size || 16384,
              utxoCostPerWord: protocolParams.utxo_cost_per_word || 4310
            },
            utxos: utxos.slice(0, 3),
            metadata: cip25Metadata,
            policyId,
            assetName,
            estimatedFee: {
              ada: totalFeeAda,
              lovelace: totalFeeLovelace
            }
          },
          message: 'Transaction ready for signing',
          instructions: 'Please sign this transaction with your wallet'
        })
      }
    }

    // Step 2: Submit signed transaction
    if (signedTransaction) {
      console.log('Submitting signed NFT transaction...')
      
      const submitResponse = await fetch(`${KOIOS_BASE_URL}/submittx`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/cbor',
          'Accept': 'application/json'
        },
        body: signedTransaction
      })

      if (!submitResponse.ok) {
        const errorText = await submitResponse.text()
        throw new Error(`Transaction submission failed: ${submitResponse.status} - ${errorText}`)
      }

      const result = await submitResponse.json()
      const txHash = result.tx_hash || result.txHash || result

      console.log('NFT transaction submitted successfully:', txHash)

      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({
          success: true,
          action: 'transaction_submitted',
          txHash,
          message: 'NFT minted successfully!',
          explorerUrl: `https://cardanoscan.io/transaction/${txHash}`,
          nftDetails: nftMetadata
        })
      }
    }

    // Missing required parameters
    return {
      statusCode: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Missing required parameters',
        required: 'Either (walletAddress + nftMetadata) for building or signedTransaction for submitting'
      })
    }

  } catch (error) {
    console.error('NFT mint error:', error)
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'NFT minting failed',
        message: error.message || 'Unknown error',
        timestamp: new Date().toISOString()
      })
    }
  }
}

// Simple policy ID generation (in production, use proper Cardano libraries)
function generatePolicyId() {
  return Array.from({ length: 56 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
}

// Create simplified minting transaction CBOR (placeholder for real implementation)
function createMintingTransaction({ walletAddress, utxos, policyId, assetName, metadata, fee, protocolParams }) {
  // In a real implementation, this would use cardano-serialization-lib to build proper CBOR
  // For now, return a placeholder that indicates the transaction structure
  const txStructure = {
    inputs: utxos.slice(0, 1).map(utxo => ({
      transaction_id: utxo.tx_hash,
      index: utxo.output_index
    })),
    outputs: [
      {
        address: walletAddress,
        amount: {
          coin: (parseInt(utxos[0]?.value || '1000000') - fee).toString(),
          multiasset: {
            [policyId]: {
              [Buffer.from(assetName).toString('hex')]: '1'
            }
          }
        }
      }
    ],
    fee: fee.toString(),
    auxiliary_data: {
      metadata: metadata
    },
    mint: {
      [policyId]: {
        [Buffer.from(assetName).toString('hex')]: '1'
      }
    }
  }
  
  // Return hex-encoded placeholder (real implementation would use CBOR encoding)
  return Buffer.from(JSON.stringify(txStructure)).toString('hex')
}