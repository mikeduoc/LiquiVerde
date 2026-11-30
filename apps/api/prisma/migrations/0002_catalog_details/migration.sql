ALTER TABLE "Product" ADD COLUMN "category" TEXT;
ALTER TABLE "Product" ADD COLUMN "description" TEXT;
ALTER TABLE "Product" ADD COLUMN "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN "searchName" TEXT;
ALTER TABLE "Product" ADD COLUMN "searchBrand" TEXT;
ALTER TABLE "PriceObservation" ADD COLUMN "observedOn" TEXT;
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");
CREATE INDEX "Product_category_name_id_idx" ON "Product"("category", "name", "id");
