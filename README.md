# ちょっとおかしい謎解き模擬試験

Speed・Deep・Order の試験選択、受検、採点を試せる静的サイトです。試験仕様と問題は試作データです。

## 確認方法

- `docs/index.html` をブラウザーで開くと試せます。
- サーバーで確認する場合は、リポジトリのルートで `python3 -m http.server 8000 --directory docs` を実行します。
- 動作チェックは Node.js で `node tests/check.mjs` を実行します。依存パッケージのインストールは不要です。

## GitHub Pages

公開時は Settings → Pages で `Deploy from a branch` を選び、`main` の `/docs` を公開元に設定します。
