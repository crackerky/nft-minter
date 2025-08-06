# デプロイメントガイド

## 🚀 Vercelデプロイ（推奨）

### ステップ1: Vercelにアクセス
1. https://vercel.com にアクセス
2. GitHubアカウントでサインイン

### ステップ2: プロジェクトをインポート
1. 「New Project」をクリック
2. 「Import Git Repository」を選択
3. `crackerky/nft-minter` を検索・選択
4. 「Import」をクリック

### ステップ3: 環境変数を設定
「Environment Variables」セクションで以下を追加：

```
NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET = mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44
BLOCKFROST_IPFS_PROJECT_ID = ipfs5hgEaBwjiTAT8WBufZ6blgxXtqUMSa1x
NEXT_PUBLIC_NETWORK = mainnet
NEXT_PUBLIC_APP_NAME = Cardano NFT Minter
NEXT_PUBLIC_MAX_BATCH_SIZE = 25
NEXT_PUBLIC_MAX_FILE_SIZE = 104857600
```

### ステップ4: デプロイ
1. 「Deploy」をクリック
2. 3-5分で完了
3. URLが生成されます（例：https://nft-minter-abc123.vercel.app）

---

## 🌐 Netlifyデプロイ

### ステップ1: Netlifyにアクセス
1. https://netlify.com にアクセス
2. GitHubアカウントでサインイン

### ステップ2: サイトをデプロイ
1. 「New site from Git」をクリック
2. GitHub を選択
3. `crackerky/nft-minter` リポジトリを選択

### ステップ3: ビルド設定
- **Build command**: `npm run build`
- **Publish directory**: `.next`

### ステップ4: 環境変数を設定
Site Settings → Environment variables で追加：

```
NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET = mainnet40eAYIJ66MPnFvbs29L4REjWBahvtd44
BLOCKFROST_IPFS_PROJECT_ID = ipfs5hgEaBwjiTAT8WBufZ6blgxXtqUMSa1x
NEXT_PUBLIC_NETWORK = mainnet
```

---

## ⚡ 1クリックデプロイボタン

### Vercel
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/crackerky/nft-minter&env=NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET,BLOCKFROST_IPFS_PROJECT_ID,NEXT_PUBLIC_NETWORK&envDescription=Blockfrost%20API%20keys%20and%20network%20configuration&envLink=https://github.com/crackerky/nft-minter#setup)

### Netlify
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/crackerky/nft-minter)

---

## 🔧 トラブルシューティング

### 404 Page Not Found
- 環境変数が正しく設定されているか確認
- ビルドが成功しているか確認
- リビルド・再デプロイを試す

### Build エラー
- Node.jsバージョンを18以上に設定
- 環境変数の値に余分なスペースがないか確認

### IPFS エラー
- IPFS プロジェクトIDが `ipfs` で始まっているか確認
- Blockfrostのプロジェクトが有効か確認