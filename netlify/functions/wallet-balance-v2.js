// Improved Netlify Function for wallet balance using correct Koios API endpoints
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

// Convert hex to Bech32 address (simplified version)
function hexToBech32(hexAddress) {
  // CIP-30 returns hex encoded addresses
  // This is a simplified conversion - in production, use proper libraries
  try {
    const Buffer = require('buffer').Buffer
    const bytes = Buffer.from(hexAddress, 'hex')
    
    // Check the header byte to determine address type
    const headerByte = bytes[0]
    
    // Mainnet payment addresses start with specific headers
    // This is a placeholder - real implementation needs bech32 encoding
    if ((headerByte & 0xF0) === 0x00 || (headerByte & 0xF0) === 0x10) {
      // This is likely a mainnet payment address
      // In production, use @emurgo/cardano-serialization-lib-nodejs
      return hexAddress // Return hex for now, API might accept it
    }
    
    return hexAddress
  } catch (error) {
    console.error('Address conversion error:', error)
    return hexAddress
  }
}

exports.handler = async (event, context) => {
  // Handle CORS preflight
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
      body: JSON.stringify({ error: 'Method not allowed' })
    }
  }

  try {
    const requestBody = JSON.parse(event.body)
    console.log('Request body:', requestBody)
    
    const { walletAddress, stakeAddress, utxos } = requestBody

    // If we have UTxOs directly from the wallet, calculate balance from them (PRIORITY)
    if (utxos && Array.isArray(utxos) && utxos.length > 0) {
      console.log(`Calculating balance from ${utxos.length} wallet UTxOs`)
      
      let totalLovelace = 0
      let decodedUtxos = []
      
      for (let i = 0; i < utxos.length; i++) {
        const utxo = utxos[i]
        console.log(`Processing UTxO ${i + 1}:`, typeof utxo, utxo?.substring ? utxo.substring(0, 40) + '...' : utxo)
        
        if (typeof utxo === 'string') {
          // It's a CBOR hex string - decode it properly
          try {
            // Simple CBOR decoding for UTxO value
            // UTxO structure typically starts with tx_hash + tx_index + output
            // Look for the value field in the CBOR data
            
            const hex = utxo
            // Find ADA value patterns in CBOR
            // Look for common lovelace amounts (6 digits typical)
            const matches = hex.match(/1a([0-9a-f]{8})/gi) // CBOR uint32
            
            if (matches) {
              for (const match of matches) {
                const valueHex = match.substring(2) // Remove '1a' prefix
                const value = parseInt(valueHex, 16)
                
                // Reasonable range for UTxO values (1 ADA to 10000 ADA)
                if (value >= 1000000 && value <= 10000000000) {
                  console.log(`Found potential ADA value: ${value} lovelace (${(value / 1000000).toFixed(6)} ADA)`)
                  totalLovelace += value
                  decodedUtxos.push({ hex: match, value, ada: (value / 1000000).toFixed(6) })
                  break // Take first reasonable value per UTxO
                }
              }
            }
          } catch (decodeError) {
            console.warn(`Failed to decode UTxO ${i + 1}:`, decodeError)
          }
        } else if (typeof utxo === 'object') {
          // Object format
          const value = utxo.amount || utxo.value || utxo.coin || 0
          if (typeof value === 'string') {
            totalLovelace += parseInt(value)
          } else if (typeof value === 'number') {
            totalLovelace += value
          }
          console.log(`UTxO ${i + 1} object value:`, value)
        }
      }
      
      const balanceAda = (totalLovelace / 1000000).toFixed(6)
      console.log(`Total calculated from UTxOs: ${totalLovelace} lovelace = ${balanceAda} ADA`)
      
      if (totalLovelace > 0) {
        return {
          statusCode: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          },
          body: JSON.stringify({
            success: true,
            balance: balanceAda,
            balanceLovelace: totalLovelace.toString(),
            utxoCount: utxos.length,
            decodedUtxos,
            source: 'wallet_utxos_decoded',
            message: `Balance calculated from ${utxos.length} wallet UTxOs`
          })
        }
      }
    }

    // Process different address types
    let addressToQuery = null
    let addressType = null
    
    if (walletAddress) {
      // Check if it's hex or bech32
      if (walletAddress.startsWith('addr1')) {
        // Already bech32 payment address
        addressToQuery = walletAddress
        addressType = 'payment'
        console.log('Using bech32 payment address:', addressToQuery)
      } else if (walletAddress.length > 100) {
        // Likely hex encoded, try to use as-is or convert
        addressToQuery = walletAddress
        addressType = 'payment_hex'
        console.log('Using hex payment address:', addressToQuery.substring(0, 20) + '...')
      }
    }
    
    if (stakeAddress && stakeAddress.startsWith('stake1')) {
      // We have a stake address, use account endpoints
      console.log('Using stake address for account query:', stakeAddress)
      
      try {
        // Use account_info for stake addresses
        const accountResponse = await fetch(`${KOIOS_BASE_URL}/account_info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _stake_addresses: [stakeAddress]
          })
        })
        
        console.log('Account info response status:', accountResponse.status)
        
        if (accountResponse.ok) {
          const accountData = await accountResponse.json()
          console.log('Account data:', accountData)
          
          if (accountData && accountData.length > 0) {
            const account = accountData[0]
            const totalBalance = account.total_balance || account.controlled_amount || '0'
            const balanceAda = (parseInt(totalBalance) / 1000000).toFixed(6)
            
            return {
              statusCode: 200,
              headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
              },
              body: JSON.stringify({
                success: true,
                balance: balanceAda,
                balanceLovelace: totalBalance,
                stakeAddress: stakeAddress,
                poolId: account.delegated_pool,
                source: 'koios_account_info',
                accountData: account
              })
            }
          }
        }
      } catch (accountError) {
        console.error('Account query failed:', accountError)
      }
    }
    
    // Try payment address if we have one
    if (addressToQuery) {
      console.log('Querying address info for:', addressToQuery.substring(0, 20) + '...')
      
      try {
        // For payment addresses, use address_info
        const addressResponse = await fetch(`${KOIOS_BASE_URL}/address_info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _addresses: [addressToQuery]
          })
        })
        
        console.log('Address info response status:', addressResponse.status)
        
        if (addressResponse.ok) {
          const addressData = await addressResponse.json()
          console.log('Address data:', addressData)
          
          if (addressData && addressData.length > 0) {
            const info = addressData[0]
            const balance = info.balance || '0'
            const balanceAda = (parseInt(balance) / 1000000).toFixed(6)
            
            // Calculate from UTxO set if available
            let utxoBalance = '0'
            if (info.utxo_set && Array.isArray(info.utxo_set)) {
              const utxoTotal = info.utxo_set.reduce((sum, utxo) => {
                return sum + parseInt(utxo.value || '0')
              }, 0)
              utxoBalance = (utxoTotal / 1000000).toFixed(6)
            }
            
            return {
              statusCode: 200,
              headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
              },
              body: JSON.stringify({
                success: true,
                balance: balance !== '0' ? balanceAda : utxoBalance,
                balanceLovelace: balance !== '0' ? balance : (parseFloat(utxoBalance) * 1000000).toString(),
                address: info.address,
                stakeAddress: info.stake_address,
                source: 'koios_address_info',
                utxoCount: info.utxo_set ? info.utxo_set.length : 0
              })
            }
          }
        }
      } catch (addressError) {
        console.error('Address query failed:', addressError)
      }
      
      // Fallback: try lightweight address_outputs
      try {
        console.log('Trying lightweight address_outputs endpoint')
        
        const outputsResponse = await fetch(`${KOIOS_BASE_URL}/address_outputs`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _addresses: [addressToQuery]
          })
        })
        
        if (outputsResponse.ok) {
          const outputsData = await outputsResponse.json()
          console.log('Outputs data:', outputsData)
          
          if (Array.isArray(outputsData)) {
            const totalLovelace = outputsData.reduce((sum, output) => {
              return sum + parseInt(output.value || '0')
            }, 0)
            
            const balanceAda = (totalLovelace / 1000000).toFixed(6)
            
            return {
              statusCode: 200,
              headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
              },
              body: JSON.stringify({
                success: true,
                balance: balanceAda,
                balanceLovelace: totalLovelace.toString(),
                source: 'koios_address_outputs',
                outputCount: outputsData.length
              })
            }
          }
        }
      } catch (outputsError) {
        console.error('Outputs query failed:', outputsError)
      }
    }
    
    // All methods failed
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Failed to get wallet balance',
        message: 'Could not retrieve balance from any endpoint',
        attemptedAddress: addressToQuery ? addressToQuery.substring(0, 20) + '...' : 'none',
        attemptedStake: stakeAddress || 'none'
      })
    }

  } catch (error) {
    console.error('Handler error:', error)
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Internal server error',
        message: error.message || 'Unknown error'
      })
    }
  }
}