# 🗂️ GSS テーブル設計 & AppSheet / DuckDB 連携たたき台

## 1. GSS シート定義（シート名：`house_photos`）
1シート＝DuckDBの1テーブルとしてそのまま扱える、最小8列構成です。

| 列 | カラム名 | AppSheet 型 | 役割・入力例 |
| :--- | :--- | :--- | :--- |
| A | `photo_id` | `Text` (Key / `UNIQUEID()`) | 写真レコードの一意ID（例：`ph_001`） |
| B | `taken_at` | `DateTime` (Initial: `NOW()`) | 撮影日時 |
| C | `room_area` | `Enum` | 場所（`リビング`, `キッチン`, `玄関`, `寝室`, `屋外`, `その他`） |
| D | `category` | `Enum` | 種別（`保証書・説明書`, `修理・メンテ`, `収納・配置`, `思い出`, `その他`） |
| E | `title` | `Text` | ひとことタイトル（例：`エアコン型番シール`） |
| F | `photo_image` | `Image` | スマホカメラで撮影した画像パス |
| G | `status` | `Enum` | 状態（`未整理`, `確認待ち`, `保存完了`） |
| H | `memo` | `LongText` | 補足メモ（型番テキスト・購入日など） |

---

## 2. A1貼り付け用サンプルCSV
```csv
photo_id,taken_at,room_area,category,title,photo_image,status,memo
ph_001,2026-12-05 09:30:00,リビング,保証書・説明書,エアコン型番と保証書,,保存完了,2024年製 フィルター掃除予定
ph_002,2026-12-05 09:45:00,キッチン,修理・メンテ,水栓パッキンの型番,,未整理,ホームセンターで交換部品を探す
ph_003,2026-12-05 10:00:00,玄関,収納・配置,防災リュックの中身チェック,,確認待ち,賞味期限2027年までOK
```

---

## 3. DuckDB-Wasm での確認用 SQL サンプル
GSS から `house_photos` を取り込んだあと、PC側でサッと確認できる SQL です。

```sql
-- 場所 × ステータス別の枚数集計
SELECT
  room_area,
  status,
  COUNT(*) AS photo_count
FROM house_photos
GROUP BY room_area, status
ORDER BY photo_count DESC;

-- 未整理・確認待ちの写真だけ抽出
SELECT photo_id, taken_at, room_area, title, memo
FROM house_photos
WHERE status IN ('未整理', '確認待ち')
ORDER BY taken_at DESC;
```
