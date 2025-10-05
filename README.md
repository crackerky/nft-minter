# Cardano NFT Minter

CardanoでNFTを安くミントするWebアプリケーション。バッチミント機能により1個あたり0.02-0.03 ADAでNFTをミントできます。

## 特徴

- **超低コスト**: バッチミントで1NFTあたり0.02-0.03 ADA
- **バッチミント**: 最大25個のNFTを一度にミント
- **IPFS統合**: Blockfrost APIによる自動画像アップロード
- **ウォレット対応**: Nami、Eternl、Yoroi、Laceをサポート
- **CIP-25準拠**: 標準的なNFTメタデータ形式
- **Native Script**: スマートコントラクト不要で安全
- **最適化された接続**: enable()の再利用とシリアル化されたウォレットコール

## 技術スタック

- **フロントエンド**: Next.js 15 + TypeScript + Tailwind CSS
- **Cardano SDK**: Lucid-Cardano
- **API**: Blockfrost (IPFS + Cardano)
- **ウォレット**: Browser Extension Wallets

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

**重要**: NFTの画像保存にはBlockfrost IPFS APIが必要です。

#### Blockfrost APIキーの取得
1. [Blockfrost.io](https://blockfrost.io)にアカウント作成
2. 新しいプロジェクトを作成:
   - **Cardano**: ネットワーク用（Mainnet/Preprod）
   - **IPFS**: 画像保存用（必須）
3. 各プロジェクトのAPIキーを取得

#### 環境変数ファイルの作成

`.env.local`ファイルを作成し、以下を設定:

```env
# Blockfrost API Keys
NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET=your_mainnet_project_id_here
NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_PREPROD=your_preprod_project_id_here
BLOCKFROST_IPFS_PROJECT_ID=your_ipfs_project_id_here

# Network Selection (mainnet | preprod)
NEXT_PUBLIC_NETWORK=preprod

# App Configuration
NEXT_PUBLIC_APP_NAME=Cardano NFT Minter
NEXT_PUBLIC_MAX_BATCH_SIZE=25
NEXT_PUBLIC_MAX_FILE_SIZE=104857600
```

### 3. Blockfrost APIキーの取得

1. [Blockfrost.io](https://blockfrost.io/)でアカウント作成
2. Cardanoプロジェクト（MainnetまたはPreprod）を作成
3. IPFSプロジェクトを作成
4. APIキーを`.env.local`に設定

### 4. 開発サーバーの起動

```bash
npm run dev
```

http://localhost:3000 でアプリケーションが利用できます。

## 使用方法

### ウォレット接続

1. サポートされているウォレット（Nami、Eternl、Yoroi、Lace）をインストール
2. ウォレットを適切なネットワーク（MainnetまたはPreprod）に設定
3. 「Connect Wallet」ボタンをクリック

### シングルNFTミント

1. 「Single NFT」タブを選択
2. 画像をアップロード（最大100MB）
3. NFT名と説明を入力
4. オプションでトレイト（属性）を追加
5. 「Estimate Fee」で手数料を確認
6. 「Mint NFT」でミント実行

### バッチミント

1. 「Batch Mint」タブを選択
2. 各NFTの情報を入力（最大25個）
3. 「Add Another NFT」で追加NFTを作成
4. 「Estimate Fee」でバッチ手数料を確認
5. 「Mint X NFTs」でバッチミント実行

## 手数料構造

- **シングルミント**: 約0.17 ADA
- **バッチミント（10個）**: 約0.492 ADA（0.049 ADA/NFT）
- **バッチミント（25個）**: 約0.67 ADA（0.027 ADA/NFT）

## API エンドポイント

### POST /api/upload
画像をIPFSにアップロード

### GET /api/transaction-status
トランザクション状態を確認

### POST /api/estimate-fee
ミント手数料を計算

## トラブルシューティング

### WASM初期化エラー

このプロジェクトは、Cardano Serialization Libraryの適切な初期化を保証するために、Loaderパターンを使用しています。

**エラー例**: `__wbindgen_add_to_stack_pointer is not a function`

**解決方法**:
- ブラウザコンソールでCardano診断を実行: 開発モードで自動的に実行されます
- WASMが事前ロードされていることを確認（コンソールに「✅ Cardano WASM pre-loaded successfully」が表示される）
- HTTPSを使用していることを確認（file://では動作しません）

### ウォレット接続の問題

1. **ポップアップがブロックされている**: ブラウザのポップアップ許可設定を確認
2. **複数のウォレットが干渉**: 一時的に他のCardanoウォレット拡張機能を無効化
3. **接続タイムアウト**: ページをリロードして再試行

## セキュリティ

- APIキーはサーバーサイドでのみ使用
- ウォレット秘密鍵はブラウザで管理
- CORS設定による適切なアクセス制御
- レート制限実装

## デプロイ

### Vercel

```bash
npm run build
```

環境変数をVercelの設定で追加し、デプロイしてください。

### 他のプラットフォーム

Next.jsの標準的なデプロイメント手順に従ってください。

## トラブルシューティング

### よくある問題

1. **ウォレット接続エラー**
   - ウォレットが正しいネットワークに設定されているか確認
   - ブラウザの拡張機能が有効になっているか確認

2. **IPFS アップロードエラー**
   - Blockfrost IPFS APIキーが正しく設定されているか確認
   - ファイルサイズが100MB以下であることを確認

3. **ミントエラー**
   - ウォレット残高が十分であることを確認
   - ネットワークの混雑状況を確認

## 貢献

プルリクエストやイシューの報告を歓迎します。

## ライセンス

MIT License

## 参考資料

- [Cardano Developer Portal](https://developers.cardano.org/)
- [Blockfrost API Documentation](https://docs.blockfrost.io/)
- [Lucid Documentation](https://lucid.spacebudz.io/)
- [CIP-25 NFT Metadata Standard](https://cips.cardano.org/cip/CIP-25)