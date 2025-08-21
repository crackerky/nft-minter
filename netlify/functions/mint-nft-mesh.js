// NFT Minting function using Mesh.js
const { Transaction, KoiosProvider } = require('@meshsdk/core')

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
      action,
      walletAddress,
      nftMetadata,
      utxos,
      network = 'mainnet'
    } = JSON.parse(event.body || '{}')

    console.log('Mesh.js NFT Mint request:', {
      action,
      hasWalletAddress: !!walletAddress,
      hasNftMetadata: !!nftMetadata,
      hasUtxos: !!utxos,
      network
    })

    // Initialize Koios provider
    const koiosProvider = new KoiosProvider(
      network === 'mainnet' ? 'api' : 'preprod'
    )

    if (action === 'buildTransaction') {
      // Build transaction for NFT minting
      console.log('Building NFT transaction with Mesh.js...')
      
      if (!walletAddress || !nftMetadata) {
        throw new Error('Missing required parameters')
      }

      // Get current slot for TTL
      const currentSlot = await koiosProvider.fetchCurrentSlot()
      const invalidAfter = currentSlot + 7200 // 2 hours
      
      // Generate asset name
      const timestamp = Date.now()
      const assetName = nftMetadata.name
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 20) + timestamp
      
      // Create CIP-25 metadata
      const cip25Metadata = {
        721: {
          [generatePolicyId()]: {
            [assetName]: {
              name: nftMetadata.name,
              description: nftMetadata.description,
              image: nftMetadata.image,
              mediaType: nftMetadata.mediaType || 'image/png',
              ...(nftMetadata.traits && { attributes: nftMetadata.traits })
            }
          }
        }
      }
      
      // Build transaction structure
      const txData = {
        inputs: utxos?.slice(0, 3) || [],
        outputs: [{
          address: walletAddress,
          value: {
            lovelace: '2000000'
          }
        }],
        mint: [{
          assetName: assetName,
          quantity: '1'
        }],
        metadata: cip25Metadata,
        ttl: invalidAfter,
        fee: '300000' // 0.3 ADA
      }
      
      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({
          success: true,
          transactionData: txData,
          assetName: assetName,
          estimatedFee: '0.3',
          message: 'Transaction data prepared for Mesh.js'
        })
      }
      
    } else if (action === 'submitTransaction') {
      // This would submit a signed transaction
      // In practice, this is usually done client-side
      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({
          success: false,
          message: 'Transaction submission should be done client-side with Mesh.js'
        })
      }
      
    } else {
      // Get protocol parameters or other info
      const protocolParams = await koiosProvider.fetchProtocolParameters()
      
      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({
          success: true,
          protocolParams: protocolParams,
          currentSlot: await koiosProvider.fetchCurrentSlot(),
          message: 'Mesh.js provider initialized successfully'
        })
      }
    }
    
  } catch (error) {
    console.error('Mesh.js NFT mint error:', error)
    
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

// Generate a simple policy ID for testing
function generatePolicyId() {
  return Array.from({ length: 56 }, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('')
}