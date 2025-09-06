/**
 * NFTミントのテストスクリプト
 * MeshTxBuilderを使用した直接的なテスト
 */

async function testMint() {
  try {
    console.log('=== NFT Mint Test Start ===')
    
    // Mesh.jsをインポート
    const { MeshTxBuilder } = await import('@meshsdk/core')
    
    // テスト用のUTxOデータ（Mesh形式）
    const mockUtxos = [
      {
        input: {
          txHash: '0'.repeat(64),
          outputIndex: 0
        },
        output: {
          address: 'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae',
          amount: [
            { unit: 'lovelace', quantity: '10000000' } // 10 ADA
          ]
        }
      }
    ]
    
    // テスト用のアドレス（Preprod）
    const testAddress = 'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae'
    
    // プロトコルパラメータ（Preprod）
    const protocolParams = {
      minFeeA: 44,
      minFeeB: 155381,
      maxTxSize: 16384,
      maxBlockBodySize: 90112,
      maxBlockHeaderSize: 1100,
      keyDeposit: 2000000,
      poolDeposit: 500000000,
      minPoolCost: 340000000,
      priceMem: 0.0577,
      priceStep: 0.0000721,
      maxTxExecutionUnits: {
        mem: 14000000,
        steps: 10000000000
      },
      maxBlockExecutionUnits: {
        mem: 62000000,
        steps: 20000000000
      },
      maxValueSize: 5000,
      collateralPercentage: 150,
      maxCollateralInputs: 3,
      coinsPerUtxoSize: 4310
    }
    
    console.log('Creating MeshTxBuilder...')
    const txBuilder = new MeshTxBuilder({
      params: protocolParams,
      verbose: true
    })
    
    console.log('Setting UTxOs...')
    txBuilder.selectUtxosFrom(mockUtxos)
    
    console.log('Adding output...')
    txBuilder.txOut(testAddress, [
      { unit: 'lovelace', quantity: '2000000' }
    ])
    
    console.log('Setting change address...')
    txBuilder.changeAddress(testAddress)
    
    console.log('Adding metadata...')
    txBuilder.metadataValue('674', {
      msg: ['Test NFT', 'Created by test script']
    })
    
    console.log('Attempting to complete transaction...')
    try {
      const unsignedTx = txBuilder.completeSync()
      console.log('✅ Transaction built successfully!')
      console.log('Unsigned Tx:', unsignedTx.substring(0, 100) + '...')
    } catch (error) {
      console.error('❌ completeSync failed:', error)
      console.log('Error details:', {
        message: error.message,
        stack: error.stack
      })
    }
    
  } catch (error) {
    console.error('Test failed:', error)
  }
}

// Node.js環境でのみ実行
if (typeof window === 'undefined') {
  testMint().then(() => {
    console.log('=== Test Complete ===')
  }).catch(error => {
    console.error('Test error:', error)
  })
}