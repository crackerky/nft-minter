# Netlifyデプロイ手順

## 📋 準備完了！以下の手順でデプロイしてください

### ステップ1: Netlifyにログイン
1. https://app.netlify.com にアクセス
2. GitHubアカウントでログイン

### ステップ2: 新しいサイトを作成
1. 「Add new site」→「Import an existing project」をクリック
2. 「Deploy with GitHub」を選択
3. `crackerky/nft-minter` リポジトリを検索・選択
4. 「Deploy nft-minter」をクリック

### ステップ3: デプロイ設定
以下の設定が自動的に適用されます：
- **Base directory**: 空欄
- **Build command**: `npm run build`
- **Publish directory**: `out`
- **環境変数**: netlify.toml で設定済み

### ステップ4: デプロイ
1. 「Deploy site」をクリック
2. 3-5分でデプロイ完了
3. 自動生成されたURLにアクセス

## ✅ 設定済みの内容

### netlify.toml
- ビルドコマンド設定
- 環境変数設定
- Next.jsプラグイン
- リダイレクト設定
- セキュリティヘッダー

### 環境変数（自動設定）
```
NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET = mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44
BLOCKFROST_IPFS_PROJECT_ID = ipfs5hgEaBwjiTAT8WBufZ6blgxXtqUMSa1x
NEXT_PUBLIC_NETWORK = mainnet
```

## 🔧 トラブルシューティング

### ビルドエラーが出る場合
1. Site settings → Build & deploy
2. Environment variables で環境変数を再確認
3. Clear cache and retry deploy

### 404エラーが出る場合
- すでに`_redirects`ファイルを設定済みなので、正常に動作するはずです
- 再デプロイを試してください

## 🎯 デプロイ後の確認

1. ウォレット接続テスト
2. 画像アップロードテスト
3. NFTミント機能テスト

## 📝 カスタムドメイン（オプション）

1. Site settings → Domain management
2. Add custom domain
3. DNS設定を更新