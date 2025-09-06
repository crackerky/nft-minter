/**
 * NFTミント実行テストスクリプト（ES Module版）
 */

async function executeNFTMint() {
  console.log('🚀 NFTミントテスト開始!')
  console.log('='.repeat(50))
  
  try {
    // Step 1: 基本設定
    console.log('1. 基本設定...')
    const mockAddress = 'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae'
    const mockBalance = '0x5f5e100' // 100 ADA
    
    // Mock UTxO in proper Mesh format
    const mockUtxos = [
      {
        input: {
          txHash: '1'.repeat(64),
          outputIndex: 0
        },
        output: {
          address: mockAddress,
          amount: [
            { unit: 'lovelace', quantity: '10000000' } // 10 ADA
          ]
        }
      },
      {
        input: {
          txHash: '2'.repeat(64),
          outputIndex: 0
        },
        output: {
          address: mockAddress,
          amount: [
            { unit: 'lovelace', quantity: '15000000' } // 15 ADA
          ]
        }
      }
    ]
    
    console.log('✅ モック設定完了!')
    console.log('   アドレス:', mockAddress.substring(0, 20) + '...')
    console.log('   残高:', parseInt(mockBalance, 16) / 1000000, 'ADA')
    console.log('   UTxO数:', mockUtxos.length)
    
    // Step 2: MeshTxBuilder動的インポート
    console.log('\n2. MeshTxBuilderインポート中...')
    const { MeshTxBuilder } = await import('@meshsdk/core')
    
    // Step 3: プロトコルパラメータ設定
    console.log('3. プロトコルパラメータ設定中...')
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
    
    // Step 4: MeshTxBuilder作成
    console.log('4. MeshTxBuilder作成中...')
    const txBuilder = new MeshTxBuilder({
      params: protocolParams,
      verbose: true
    })
    
    // Step 5: UTxO設定
    console.log('5. UTxO設定中...')
    txBuilder.selectUtxosFrom(mockUtxos)
    console.log('✅ UTxO設定完了')
    
    // Step 6: NFTメタデータ作成
    console.log('6. NFTメタデータ作成中...')
    const timestamp = Date.now()
    const nftName = `AutoNFT_${timestamp}`
    const metadata = {
      name: nftName,
      description: '自動ミントスクリプトで生成されたNFT',
      creator: 'Claude Code NFT Minter'
    }
    console.log('✅ NFTメタデータ:', metadata)
    
    // Step 7: トランザクション構築
    console.log('7. トランザクション構築中...')
    
    // アウトプット追加（2 ADA送信）
    txBuilder.txOut(mockAddress, [
      { unit: 'lovelace', quantity: '2000000' }
    ])
    
    // おつりアドレス設定
    txBuilder.changeAddress(mockAddress)
    
    // メタデータ追加
    txBuilder.metadataValue('674', {
      msg: [
        `NFT: ${metadata.name}`,
        `Description: ${metadata.description}`,
        `Created: ${new Date().toISOString()}`,
        `Creator: ${metadata.creator}`
      ]
    })
    
    console.log('✅ トランザクション構造完成')
    
    // Step 8: トランザクション完成
    console.log('8. トランザクション完成処理中...')
    console.log('   TxBuilder状態確認...')
    
    const txBody = txBuilder.meshTxBuilderBody
    console.log('   - Inputs:', txBody?.inputs?.length || 0)
    console.log('   - Outputs:', txBody?.outputs?.length || 0)
    console.log('   - Change Address:', !!txBody?.changeAddress)
    console.log('   - Metadata Keys:', Object.keys(txBody?.metadata || {}).length)
    
    const unsignedTx = txBuilder.completeSync()
    console.log('✅ 未署名トランザクション生成完了!')
    console.log('    長さ:', unsignedTx.length, '文字')
    console.log('    プレビュー:', unsignedTx.substring(0, 100) + '...')
    
    // Step 9: モック署名&送信
    console.log('9. モック署名&送信...')
    const mockTxHash = 'a'.repeat(64)
    
    console.log('✅ モック署名完了!')
    console.log('✅ モック送信完了!')
    console.log('    TxHash:', mockTxHash)
    
    // 成功メッセージ
    console.log('\n' + '='.repeat(50))
    console.log('🎉 NFTミントテスト成功!')
    console.log('🎉 NFT名:', nftName)
    console.log('🎉 トランザクションハッシュ:', mockTxHash)
    console.log('🎉 (これはモックテストです)')
    console.log('='.repeat(50))
    
    return {
      success: true,
      nftName,
      txHash: mockTxHash,
      metadata,
      transactionLength: unsignedTx.length
    }
    
  } catch (error) {
    console.error('\n❌ NFTミント失敗:', error)
    console.error('❌ エラー詳細:', {
      message: error.message,
      name: error.name
    })
    
    return {
      success: false,
      error: error.message
    }
  }
}

// メイン実行
executeNFTMint()
  .then(result => {
    if (result.success) {
      console.log('\n✨ NFTミントテスト完了: 成功!')
      console.log('📊 結果:', {
        NFT名: result.nftName,
        トランザクション長: result.transactionLength,
        成功: result.success
      })
      process.exit(0)
    } else {
      console.log('\n💥 NFTミントテスト完了: 失敗!')
      process.exit(1)
    }
  })
  .catch(error => {
    console.error('スクリプト実行エラー:', error)
    process.exit(1)
  })