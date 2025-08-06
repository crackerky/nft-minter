#!/bin/bash

# IPFS API テストスクリプト
# 使用方法: ./test-ipfs-api.sh your_ipfs_project_id_here

if [ -z "$1" ]; then
    echo "使用方法: $0 <IPFS_PROJECT_ID>"
    echo "例: $0 ipfs_ABC123DEF456"
    exit 1
fi

IPFS_PROJECT_ID="$1"

echo "🧪 IPFS API テスト中..."
echo "Project ID: $IPFS_PROJECT_ID"
echo ""

# IPFS Gateway テスト
curl -H "project_id: $IPFS_PROJECT_ID" \
     https://ipfs.blockfrost.io/api/v0/ipfs/gateway

echo ""
echo ""

if [ $? -eq 0 ]; then
    echo "✅ IPFS API テスト成功！"
else
    echo "❌ IPFS API テスト失敗。プロジェクトIDを確認してください。"
fi