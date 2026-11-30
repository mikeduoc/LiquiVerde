-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "group" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "classification" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "PriceObservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "clp" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    CONSTRAINT "PriceObservation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SustainabilityEvidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "value" REAL,
    "source" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    CONSTRAINT "SustainabilityEvidence_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SustainabilityEvidence_productId_dimension_key" ON "SustainabilityEvidence"("productId", "dimension");
