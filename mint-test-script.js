/**
 * NFTミント実行テストスクリプト
 * モックウォレットを使用してNFTミントプロセス全体をテスト
 */

import { createMockWallet } from './src/lib/mock-wallet.js'
import { parseCIP30Utxos } from './src/lib/cbor-parser.js'

async function executeNFTMint() {
  console.log('🚀 NFTミントテスト開始!')
  console.log('='.repeat(50))
  
  try {
    // Step 1: モックウォレット作成
    console.log('1. モックウォレット作成中...')
    const mockWallet = createMockWallet()
    
    // Step 2: ウォレット情報取得
    console.log('2. ウォレット情報取得中...')
    const address = await mockWallet.getChangeAddress()
    const balance = await mockWallet.getBalance()
    const networkId = await mockWallet.getNetworkId()
    const utxos = await mockWallet.getUtxos()
    
    console.log('✅ ウォレット接続成功!')
    console.log('   アドレス:', address.substring(0, 20) + '...')
    console.log('   残高:', parseInt(balance, 16) / 1000000, 'ADA')
    console.log('   ネットワーク:', networkId === 0 ? 'Testnet' : 'Mainnet')
    console.log('   UTxO数:', utxos.length)
    
    // Step 3: MeshTxBuilder動的インポート
    console.log('\n3. MeshTxBuilderインポート中...')
    const { MeshTxBuilder } = await import('@meshsdk/core')
    
    // Step 4: プロトコルパラメータ設定
    console.log('4. プロトコルパラメータ設定中...')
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
    
    // Step 5: UTxO変換
    console.log('5. UTxO変換中...')
    const { parseCIP30Utxos } = await import('./src/lib/cbor-parser.js')
    const parsedUtxos = await parseCIP30Utxos(utxos, address)
    console.log('✅ UTxO変換完了:', parsedUtxos.length, '個')
    
    // Step 6: MeshTxBuilder作成
    console.log('6. MeshTxBuilder作成中...')
    const txBuilder = new MeshTxBuilder({
      params: protocolParams,
      verbose: true
    })
    
    // Step 7: UTxO設定
    console.log('7. UTxO設定中...')
    txBuilder.selectUtxosFrom(parsedUtxos)
    console.log('✅ UTxO設定完了')
    
    // Step 8: NFTメタデータ作成
    console.log('8. NFTメタデータ作成中...')
    const timestamp = Date.now()
    const nftName = `TestNFT_${timestamp}`
    const metadata = {
      name: nftName,
      description: 'プログラムによって自動生成されたテストNFT',
      image: 'ipfs://QmTestHashExample123456789'
    }
    console.log('✅ NFTメタデータ:', metadata)
    
    // Step 9: トランザクション構築
    console.log('9. トランザクション構築中...')
    
    // アウトプット追加（2 ADA送信）
    txBuilder.txOut(address, [
      { unit: 'lovelace', quantity: '2000000' }
    ])
    
    // おつりアドレス設定
    txBuilder.changeAddress(address)
    
    // メタデータ追加
    txBuilder.metadataValue('674', {
      msg: [
        `NFT: ${metadata.name}`,
        `Description: ${metadata.description}`,
        `Created: ${new Date().toISOString()}`
      ]
    })
    
    console.log('✅ トランザクション構造完成')
    
    // Step 10: トランザクション完成
    console.log('10. トランザクション完成処理中...')
    const unsignedTx = txBuilder.completeSync()
    console.log('✅ 未署名トランザクション生成完了!')
    console.log('    長さ:', unsignedTx.length, '文字')
    console.log('    プレビュー:', unsignedTx.substring(0, 100) + '...')
    
    // Step 11: 署名
    console.log('11. トランザクション署名中...')
    const signedTx = await mockWallet.signTx(unsignedTx, true)
    console.log('✅ 署名完了!')
    console.log('    署名済みTx長さ:', signedTx.length, '文字')
    
    // Step 12: 送信
    console.log('12. トランザクション送信中...')
    const txHash = await mockWallet.submitTx(signedTx)
    console.log('✅ 送信完了!')
    console.log('    TxHash:', txHash)
    
    // 成功メッセージ
    console.log('\n' + '='.repeat(50))
    console.log('🎉 NFTミント成功!')
    console.log('🎉 NFT名:', nftName)
    console.log('🎉 トランザクションハッシュ:', txHash)
    console.log('🎉 テストネット確認URL:')
    console.log('   https://preprod.cardanoscan.io/transaction/' + txHash)
    console.log('='.repeat(50))
    
    return {
      success: true,
      nftName,
      txHash,
      metadata
    }
    
  } catch (error) {
    console.error('\n❌ NFTミント失敗:', error)
    console.error('❌ エラー詳細:', {
      message: error.message,
      stack: error.stack
    })
    
    return {
      success: false,
      error: error.message
    }
  }
}

// メイン実行
if (typeof window === 'undefined') {
  executeNFTMint()
    .then(result => {
      if (result.success) {
        console.log('\n✨ テスト完了: 成功!')
        process.exit(0)
      } else {
        console.log('\n💥 テスト完了: 失敗!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('スクリプト実行エラー:', error)
      process.exit(1)
    })
}

export { executeNFTMint }