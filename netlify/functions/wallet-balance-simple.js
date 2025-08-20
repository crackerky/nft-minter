// Simple and reliable wallet balance using Koios API only
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

// Convert hex address to bech32 (simplified)
function convertAddressFormat(hexOrBech32) {
  // If it already starts with addr1, it's bech32
  if (hexOrBech32.startsWith('addr1')) {
    return hexOrBech32
  }
  
  // If it starts with stake1, it's a stake address  
  if (hexOrBech32.startsWith('stake1')) {
    return hexOrBech32
  }
  
  // For hex stake addresses (like e1915b8e8f3ee9b422...), skip conversion
  // Koios may not accept raw hex stake addresses - we'll try as-is first
  if (hexOrBech32.length === 56 && /^[0-9a-fA-F]+$/.test(hexOrBech32)) {
    console.log('Detected hex stake address - trying as-is:', hexOrBech32.substring(0, 10) + '...')
    return hexOrBech32
  }
  
  // For payment addresses, return as-is
  return hexOrBech32
}

exports.handler = async (event, context) => {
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
    console.log('Request received:', requestBody)
    
    const { walletAddress, stakeAddress } = requestBody

    // Skip UTxO decoding completely - it's too unreliable
    console.log('Skipping UTxO CBOR decoding - using address-based queries only')

    // Method 1: Try stake address first (most reliable)
    if (stakeAddress) {
      console.log('Trying stake address method with:', stakeAddress)
      
      try {
        // Convert stake address if needed
        const processedStakeAddr = convertAddressFormat(stakeAddress)
        console.log('Processed stake address:', processedStakeAddr)
        
        // Koios account_info endpoint for stake addresses  
        const requestBody = {
          _stake_addresses: [processedStakeAddr]
        }
        
        console.log('Account query request:', JSON.stringify(requestBody))
        
        const accountResponse = await fetch(`${KOIOS_BASE_URL}/account_info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })
        
        console.log('Stake query response status:', accountResponse.status)
        
        if (accountResponse.ok) {
          const accountData = await accountResponse.json()
          console.log('Stake query data:', accountData)
          
          if (accountData && accountData.length > 0) {
            const account = accountData[0]
            const totalBalance = account.total_balance || account.controlled_amount || account.balance || '0'
            const balanceAda = (parseInt(totalBalance) / 1000000).toFixed(6)
            
            console.log(`Stake method success: ${totalBalance} lovelace = ${balanceAda} ADA`)
            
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
                source: 'koios_stake_address',
                stakeAddress: processedStakeAddr,
                rawData: account
              })
            }
          }
        }
      } catch (stakeError) {
        console.error('Stake address method failed:', stakeError)
      }
    }

    // Method 2: Try payment address
    if (walletAddress) {
      console.log('Trying payment address method with:', walletAddress.substring(0, 20) + '...')
      
      try {
        const processedAddr = convertAddressFormat(walletAddress)
        console.log('Processed payment address:', processedAddr.substring(0, 20) + '...')
        
        const addressResponse = await fetch(`${KOIOS_BASE_URL}/address_info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _addresses: [processedAddr]
          })
        })
        
        console.log('Address query response status:', addressResponse.status)
        
        if (addressResponse.ok) {
          const addressData = await addressResponse.json()
          console.log('Address query data:', addressData)
          
          if (addressData && addressData.length > 0) {
            const info = addressData[0]
            const balance = info.balance || '0'
            const balanceAda = (parseInt(balance) / 1000000).toFixed(6)
            
            console.log(`Address method success: ${balance} lovelace = ${balanceAda} ADA`)
            
            return {
              statusCode: 200,
              headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
              },
              body: JSON.stringify({
                success: true,
                balance: balanceAda,
                balanceLovelace: balance,
                source: 'koios_payment_address',
                address: info.address,
                rawData: info
              })
            }
          }
        }
      } catch (addressError) {
        console.error('Payment address method failed:', addressError)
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
        error: 'Could not retrieve balance',
        message: 'Both stake and payment address methods failed',
        debugging: {
          hadStakeAddress: !!stakeAddress,
          hadWalletAddress: !!walletAddress,
          stakeAddressPreview: stakeAddress ? stakeAddress.substring(0, 20) + '...' : null,
          walletAddressPreview: walletAddress ? walletAddress.substring(0, 20) + '...' : null
        }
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