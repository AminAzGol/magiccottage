INSERT INTO "ShelfMedia" ("id", "sortOrder", "shelfId", "mediaId")
SELECT gen_random_uuid()::text, 0, c."id", m."id"
FROM "Category" c
JOIN "Media" m ON m."url" = CASE c."slug"
  WHEN 'tea' THEN '/uploads/moon-library.webp'
  WHEN 'cocoa' THEN '/uploads/midnight-cocoa.webp'
  WHEN 'vessels' THEN '/uploads/rabbit-mug.webp'
  WHEN 'candles' THEN '/uploads/tavern-hearth.webp'
  WHEN 'preserves' THEN '/uploads/potion-sheet.webp'
  WHEN 'herbs' THEN '/uploads/herb-kitchen.webp'
  ELSE NULL
END
WHERE NOT EXISTS (
  SELECT 1 FROM "ShelfMedia" sm WHERE sm."shelfId" = c."id"
);
