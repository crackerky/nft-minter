# セットアップ手順

## 現在の状況

✅ **Cardano Mainnet APIキー設定済み**
- プロジェクトID: `mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44`

⚠️ **IPFS設定が必要**
- 同じプロジェクトIDを使用していますが、IPFS専用プロジェクトが推奨されます

## 必要な作業

### 1. Blockfrost IPFS専用プロジェクト作成（推奨）

1. [Blockfrost.io](https://blockfrost.io/)にログイン
2. 「New Project」をクリック
3. プロジェクトタイプで「**IPFS**」を選択
4. プロジェクト名を入力（例：「NFT Minter IPFS」）
5. 作成されたIPFS専用プロジェクトIDをコピー

### 2. 環境変数の更新

`.env.local`ファイルを編集：

```bash
# 現在の設定
BLOCKFROST_IPFS_PROJECT_ID=mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44

# IPFSプロジェクトID取得後
BLOCKFROST_IPFS_PROJECT_ID=ipfs_YOUR_NEW_IPFS_PROJECT_ID_HERE
```

### 3. アプリケーションの再起動

```bash
npm run dev
```

## 一時的な解決策

IPFS専用プロジェクトを作成するまでの間、以下の機能が利用可能です：

### ✅ 利用可能な機能
- ウォレット接続
- 手数料見積もり
- **手動IPFS URL入力**（新機能追加済み）
- NFTメタデータ作成
- ミント処理

### 🔧 手動IPFS URL入力の使い方

1. 事前に画像をIPFSにアップロード（他のサービス使用）
2. アプリで「Manual IPFS Input」に IPFS URL または Hash を入力
3. 例：
   - `ipfs://QmYourHashHere`
   - `QmYourHashHere`

## 確認事項

### APIキーのテスト

```bash
# Cardano API（正常動作確認済み）
curl -H "project_id: mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44" \
  https://cardano-mainnet.blockfrost.io/api/v0/genesis

# IPFS API（要IPFS専用プロジェクトID）
curl -H "project_id: YOUR_IPFS_PROJECT_ID" \
  https://ipfs.blockfrost.io/api/v0/ipfs/gateway
```

## 完了後の機能

IPFS専用プロジェクトID設定完了後、以下が利用可能になります：

- ✅ 自動画像アップロード
- ✅ IPFSピン留め
- ✅ 完全自動ミント処理
- ✅ シングル＆バッチミント
- ✅ 0.02-0.03 ADA/NFT の低コストミント

## トラブルシューティング

### よくあるエラー

1. **"Network token mismatch"**
   - CardanoプロジェクトIDをIPFS APIで使用している
   - IPFS専用プロジェクトIDが必要

2. **"Forbidden"**
   - APIキーが正しくない
   - ネットワーク（mainnet/testnet）の不一致

3. **ウォレット接続エラー**
   - ウォレットが Mainnet に設定されているか確認
   - 対応ウォレット：Nami、Eternl、Yoroi、Lace