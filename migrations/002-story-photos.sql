-- Run once in TiDB SQL Editor before deploying this feature.
ALTER TABLE riteup.Post ADD COLUMN IF NOT EXISTS ImageData MEDIUMBLOB NULL;
ALTER TABLE riteup.Post ADD COLUMN IF NOT EXISTS ImageAlt VARCHAR(250) NULL;
SHOW COLUMNS FROM riteup.Post;
