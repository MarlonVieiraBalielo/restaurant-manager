-- AlterEnum
ALTER TYPE "TipoChamado" ADD VALUE 'CAMERA';

-- AlterTable
ALTER TABLE "Chamado" ADD COLUMN     "cameraAvisada" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Restaurante" ADD COLUMN     "cameraChaveHash" TEXT,
ADD COLUMN     "cameraVistaEm" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Restaurante_cameraChaveHash_key" ON "Restaurante"("cameraChaveHash");

